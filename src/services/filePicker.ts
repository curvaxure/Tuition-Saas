// Picking a file on the device (document picker or photo library) and
// shrinking images before upload (architecture.md: images compressed on
// the device first). Returns what fileService.uploadFile needs.
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AppError } from '@/lib/errors';
import { fileTypeOf, isImageType, type FileMimeType } from '@/lib/files';

import type { LocalFile } from './fileService';
import { readSize } from './fileTransfer';

export type PickSource = 'images' | 'documents';

/** Longest side after shrinking; enough for notes photos and logos. */
const MAX_SIDE = 1600;

/** PNG stays PNG (logos keep transparency); other images become JPEG. */
export async function shrinkImage(
  file: LocalFile & { width?: number; height?: number },
  type: FileMimeType,
): Promise<LocalFile> {
  const png = type === 'image/png';
  const context = ImageManipulator.manipulate(file.uri);
  const { width = 0, height = 0 } = file;
  const tooBig = Math.max(width, height) > MAX_SIDE;
  if (tooBig) {
    context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    format: png ? SaveFormat.PNG : SaveFormat.JPEG,
    compress: 0.8,
  });
  const shrunk = {
    uri: saved.uri,
    name: png ? file.name : file.name.replace(/\.[^.]*$/, '') + '.jpg',
    mimeType: png ? 'image/png' : 'image/jpeg',
    size: await readSize(saved.uri),
  };
  // A small image that only got re-encoded keeps the original when that
  // is smaller; an oversized one is always resized.
  return tooBig || shrunk.size < file.size ? shrunk : file;
}

/** Null when the person cancels. */
export async function pickFile(
  source: PickSource,
  types: readonly FileMimeType[],
): Promise<LocalFile | null> {
  if (source === 'images') {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsMultipleSelection: false,
    });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return null;
    const file = {
      uri: asset.uri,
      name: asset.fileName ?? 'image.jpg',
      mimeType: asset.mimeType ?? null,
      size: asset.fileSize ?? (await readSize(asset.uri)),
      width: asset.width,
      height: asset.height,
    };
    const type = fileTypeOf(file.name, file.mimeType);
    if (!type || !types.includes(type)) throw new AppError('file_type');
    return shrinkImage(file, type);
  }

  const result = await DocumentPicker.getDocumentAsync({
    type: [...types],
    multiple: false,
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const file: LocalFile = {
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType ?? null,
    size: asset.size ?? (await readSize(asset.uri)),
  };
  const type = fileTypeOf(file.name, file.mimeType);
  if (!type || !types.includes(type)) throw new AppError('file_type');
  return isImageType(type) ? shrinkImage(file, type) : file;
}

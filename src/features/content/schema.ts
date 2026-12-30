import { z } from 'zod';

import { cleanString } from '@/lib/text';
import { youtubeIdOf } from '@/lib/youtube';

const title = cleanString().min(1, 'content.errors.title').max(120, 'content.errors.title');

export const noteSchema = z.object({
  title,
  description: cleanString().max(2000, 'content.errors.description'),
});

export type NoteForm = z.input<typeof noteSchema>;

export const recordingSchema = z.object({
  title,
  link: cleanString().refine((link) => youtubeIdOf(link) !== null, 'content.errors.youtube'),
});

export type RecordingForm = z.input<typeof recordingSchema>;

export const classNoteSchema = z.object({
  body: cleanString().max(4000, 'content.errors.body'),
});

export type ClassNoteForm = z.input<typeof classNoteSchema>;

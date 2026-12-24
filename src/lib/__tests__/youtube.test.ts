import { youtubeEmbedUrl, youtubeIdOf } from '../youtube';

describe('youtubeIdOf', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
    '  dQw4w9WgXcQ ',
  ])('reads the id from %s', (link) => {
    expect(youtubeIdOf(link)).toBe('dQw4w9WgXcQ');
  });

  it.each([
    '',
    'https://vimeo.com/12345678901',
    'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'https://drive.google.com/file/d/abc',
    'dQw4w9WgXc',
  ])('refuses %s', (link) => {
    expect(youtubeIdOf(link)).toBeNull();
  });

  it('embeds with the privacy-enhanced player', () => {
    expect(youtubeEmbedUrl('dQw4w9WgXcQ')).toMatch(
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/,
    );
  });
});

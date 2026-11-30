import { BadRequestException } from '@nestjs/common';
import { durationToSeconds } from '../config/duration';
import { ParseCategoryCodePipe, ParseIdPipe } from './param-pipes';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it('convierte ids válidos', () => {
    expect(pipe.transform('1')).toBe(1);
    expect(pipe.transform('2147483647')).toBe(2147483647);
  });

  it.each(['0', '-1', 'abc', '1.5', '2147483648', '99999999999', '', '1e3'])(
    'rechaza %p',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(BadRequestException);
    },
  );
});

describe('ParseCategoryCodePipe', () => {
  const pipe = new ParseCategoryCodePipe();

  it('normaliza a mayúsculas', () => {
    expect(pipe.transform(' lac ')).toBe('LAC');
  });

  it.each(['', 'BEB-JUG', 'A'.repeat(11), "' OR 1=1"])('rechaza %p', (value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });
});

describe('durationToSeconds', () => {
  it.each([
    ['30s', 30],
    ['15m', 900],
    ['1h', 3600],
    ['7d', 604800],
  ])('%s = %i segundos', (value, seconds) => {
    expect(durationToSeconds(value)).toBe(seconds);
  });

  it('rechaza formatos inválidos', () => {
    expect(() => durationToSeconds('1 hora')).toThrow();
  });
});

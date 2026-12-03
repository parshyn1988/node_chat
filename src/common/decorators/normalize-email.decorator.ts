import { Transform } from 'class-transformer';

export const NormalizeEmail = () => {
  return Transform(({ value }) => (
    typeof value === 'string' ? value.trim().toLocaleLowerCase() : value
  ))
}

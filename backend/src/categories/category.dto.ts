export class CategoryDto {
  /** @example BEB */
  code!: string;
  /** El CSV de origen solo define códigos; el nombre puede no existir. */
  name!: string | null;
}

export class SubcategoryDto {
  /** @example BEB-JUG */
  code!: string;
  name!: string | null;
  /** @example BEB */
  categoryCode!: string;
}

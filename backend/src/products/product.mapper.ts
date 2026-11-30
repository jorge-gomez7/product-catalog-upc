import { toIsoUtc } from '../common/iso-date';
import { Prisma } from '../generated/prisma/client';
import { ProductDto } from './dto/product.dto';

export const productInclude = {
  subcategory: { select: { categoryCode: true } },
} satisfies Prisma.ProductInclude;

export type ProductWithCategory = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export function toProductDto(product: ProductWithCategory): ProductDto {
  return {
    id: product.id,
    upcCode: product.upcCode,
    upcPrecisionLoss: product.upcPrecisionLoss,
    upcDescription: product.upcDescription,
    categoryCode: product.subcategory.categoryCode,
    subCategoryCode: product.subcategoryCode,
    dateAdded: toIsoUtc(product.dateAdded),
    updatedDate: toIsoUtc(product.updatedDate),
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
  };
}

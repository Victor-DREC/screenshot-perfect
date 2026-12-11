import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export type PaginationProps = {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
};

export function paginateItems<T>(
  items: T[],
  currentPage: number,
  pageSize = 10,
): { pageItems: T[]; safePage: number; totalPages: number } {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * safeSize;
  return {
    pageItems: items.slice(startIndex, startIndex + safeSize),
    safePage,
    totalPages,
  };
}

function buildPageNumbers(currentPage: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize = 10,
  onPageChange,
}: PaginationProps) {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * safeSize + 1;
  const endItem = totalItems === 0 ? 0 : Math.min(totalItems, safePage * safeSize);
  const pages = buildPageNumbers(safePage, totalPages);

  return (
    <div className="pagination-bar" role="navigation" aria-label="Paginación de registros">
      <span className="pagination-info">
        {totalItems === 0
          ? "Mostrando 0 de 0 registros"
          : `Mostrando ${startItem}-${endItem} de ${totalItems} registros`}
      </span>
      <div className="pagination-controls">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage <= 1 || totalItems === 0}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft size={14} />
          Anterior
        </Button>
        <div className="pagination-pages">
          {pages.map((page, index) =>
            page === "ellipsis" ? (
              <span key={`ellipsis-${index}`} className="px-2 text-xs text-muted-foreground">
                …
              </span>
            ) : (
              <Button
                key={page}
                type="button"
                variant={page === safePage ? "default" : "outline"}
                size="sm"
                aria-current={page === safePage ? "page" : undefined}
                onClick={() => onPageChange(page)}
              >
                {page}
              </Button>
            ),
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage >= totalPages || totalItems === 0}
          onClick={() => onPageChange(safePage + 1)}
        >
          Siguiente
          <ChevronRight size={14} />
        </Button>
      </div>
    </div>
  );
}

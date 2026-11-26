import { forwardRef } from "react";
import { Select } from "@/components/ui";
import {
  useCategoryOptions,
  useDepartamentOptions,
  useFacilityOptions,
  useItemOptions,
  useSpecializationOptions,
  useSupplierOptions,
} from "@/hooks/useLookups";

type BaseProps = Omit<React.ComponentProps<typeof Select>, "options">;

export const FacilitySelect = forwardRef<HTMLSelectElement, BaseProps>(function FacilitySelect(
  { placeholder = "Selecione a unidade", ...props },
  ref,
) {
  const { data = [], isLoading } = useFacilityOptions();
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

export const DepartamentSelect = forwardRef<HTMLSelectElement, BaseProps & { facilityId?: string }>(
  function DepartamentSelect({ facilityId, placeholder = "Selecione o departamento", ...props }, ref) {
    const { data = [], isLoading } = useDepartamentOptions(facilityId || undefined);
    return (
      <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
    );
  },
);

export const CategorySelect = forwardRef<HTMLSelectElement, BaseProps>(function CategorySelect(
  { placeholder = "Selecione a categoria", ...props },
  ref,
) {
  const { data = [], isLoading } = useCategoryOptions();
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

export const ItemSelect = forwardRef<HTMLSelectElement, BaseProps>(function ItemSelect(
  { placeholder = "Selecione o item", ...props },
  ref,
) {
  const { data = [], isLoading } = useItemOptions();
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

export const SpecializationSelect = forwardRef<HTMLSelectElement, BaseProps>(function SpecializationSelect(
  { placeholder = "Selecione a área", ...props },
  ref,
) {
  const { data = [], isLoading } = useSpecializationOptions();
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

export const SupplierSelect = forwardRef<HTMLSelectElement, BaseProps>(function SupplierSelect(
  { placeholder = "Selecione o fornecedor", ...props },
  ref,
) {
  const { data = [], isLoading } = useSupplierOptions();
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

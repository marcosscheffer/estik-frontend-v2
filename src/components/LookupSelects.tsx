import { forwardRef } from "react";
import { Select } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import {
  useCategoryOptions,
  useDepartamentOptions,
  useFacilityOptions,
  useItemOptions,
  useSpecializationOptions,
  useSupplierOptions,
} from "@/hooks/useLookups";

type BaseProps = Omit<React.ComponentProps<typeof Select>, "options">;

/**
 * GET /facilities e /departaments pedem FACILITY_MANAGE no SecurityConfig.
 * Sem ela, o filtro some (`filter`) e o campo de formulário fica travado com um aviso,
 * em vez de mostrar uma lista vazia.
 */
type PlaceProps = BaseProps & { filter?: boolean };
const NO_PLACE_ACCESS = "Seu perfil não pode listar unidades e departamentos (precisa de Unidades e departamentos).";

export const FacilitySelect = forwardRef<HTMLSelectElement, PlaceProps>(function FacilitySelect(
  { placeholder = "Selecione a unidade", filter, ...props },
  ref,
) {
  const allowed = useAuth().can(access.facilities);
  const { data = [], isLoading } = useFacilityOptions(allowed);
  if (!allowed) {
    if (filter) return null;
    return <Select ref={ref} options={[]} {...props} placeholder="Sem acesso às unidades" disabled hint={NO_PLACE_ACCESS} />;
  }
  return (
    <Select key={isLoading ? "loading" : "ready"} ref={ref} options={data} placeholder={isLoading ? "Carregando..." : placeholder} {...props} />
  );
});

export const DepartamentSelect = forwardRef<HTMLSelectElement, PlaceProps & { facilityId?: string }>(
  function DepartamentSelect({ facilityId, placeholder = "Selecione o departamento", filter, ...props }, ref) {
    const allowed = useAuth().can(access.departaments);
    const { data = [], isLoading } = useDepartamentOptions(facilityId || undefined, allowed);
    if (!allowed) {
      if (filter) return null;
      return <Select ref={ref} options={[]} {...props} placeholder="Sem acesso aos departamentos" disabled />;
    }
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

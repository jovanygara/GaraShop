-- GaraShop: tabela de produtos e permissões
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price numeric(12,2) not null check (price > 0),
  emoji text default '🛍️',
  description text default '',
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Produtos visíveis para todos" on public.products;
create policy "Produtos visíveis para todos"
on public.products for select
to anon, authenticated
using (true);

drop policy if exists "Só o administrador pode adicionar" on public.products;
create policy "Só o administrador pode adicionar"
on public.products for insert
to authenticated
with check ((auth.jwt() ->> 'email') = 'jovanygara@gmail.com');

drop policy if exists "Só o administrador pode alterar" on public.products;
create policy "Só o administrador pode alterar"
on public.products for update
to authenticated
using ((auth.jwt() ->> 'email') = 'jovanygara@gmail.com')
with check ((auth.jwt() ->> 'email') = 'jovanygara@gmail.com');

drop policy if exists "Só o administrador pode eliminar" on public.products;
create policy "Só o administrador pode eliminar"
on public.products for delete
to authenticated
using ((auth.jwt() ->> 'email') = 'jovanygara@gmail.com');

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

-- Personal vehicles: model year (chosen from a list in the app, 1990 .. next year).
alter table public.vehicles add column if not exists year integer;

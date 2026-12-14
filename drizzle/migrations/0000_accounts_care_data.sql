create type public.app_role as enum ('patient', 'doctor');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  doctor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create index profiles_doctor_id_idx on public.profiles (doctor_id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own role" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.doctor_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select user_id from public.user_roles where role = 'doctor'
$$;
revoke execute on function public.doctor_ids() from public, anon;
grant execute on function public.doctor_ids() to authenticated, service_role;

-- Patients who chose the calling doctor. Empty unless the caller really is a doctor.
create or replace function public.my_patient_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id from public.profiles p
  where p.doctor_id = auth.uid()
    and exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'doctor')
$$;
revoke execute on function public.my_patient_ids() from public, anon;
grant execute on function public.my_patient_ids() to authenticated, service_role;

-- One-time role choice at first sign-in. A role can never be changed or added from the app.
create or replace function public.claim_role(_role public.app_role, _name text)
returns public.app_role language plpgsql security definer set search_path = public as $$
declare
  existing public.app_role;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.profiles (id, display_name)
  values (auth.uid(), left(coalesce(nullif(trim(_name), ''), 'User'), 80))
  on conflict (id) do update set display_name = excluded.display_name;
  select role into existing from public.user_roles where user_id = auth.uid() limit 1;
  if existing is not null then
    return existing;
  end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), _role);
  return _role;
end $$;
revoke execute on function public.claim_role(public.app_role, text) from public, anon;
grant execute on function public.claim_role(public.app_role, text) to authenticated, service_role;

create policy "Own profile, doctors, and own patients are visible" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or doctor_id = (select auth.uid()) or id in (select public.doctor_ids()));
create policy "Users create their own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Users update their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and (doctor_id is null or doctor_id in (select public.doctor_ids())));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null,
  sender_id uuid not null,
  sender_role text not null check (sender_role in ('patient', 'doctor', 'system')),
  body jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create index messages_patient_created_idx on public.messages (patient_id, created_at);
create policy "Patient and their doctor read the thread" on public.messages
  for select to authenticated
  using (patient_id = (select auth.uid()) or patient_id in (select public.my_patient_ids()));
create policy "Patient and their doctor write to the thread" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (patient_id = (select auth.uid()) and sender_role in ('patient', 'system'))
      or (patient_id in (select public.my_patient_ids()) and sender_role = 'doctor')
    )
  );

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null,
  doctor_id uuid not null,
  items jsonb not null default '[]'::jsonb,
  note text,
  created_at timestamptz not null default now()
);
grant select, insert on public.prescriptions to authenticated;
grant all on public.prescriptions to service_role;
alter table public.prescriptions enable row level security;
create index prescriptions_patient_created_idx on public.prescriptions (patient_id, created_at);
create policy "Patient and their doctor read prescriptions" on public.prescriptions
  for select to authenticated
  using (patient_id = (select auth.uid()) or patient_id in (select public.my_patient_ids()));
create policy "Doctors prescribe for their own patients" on public.prescriptions
  for insert to authenticated
  with check (doctor_id = (select auth.uid()) and patient_id in (select public.my_patient_ids()));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null,
  item_ids jsonb not null default '[]'::jsonb,
  total numeric(10, 2) not null default 0,
  prescription_id uuid references public.prescriptions(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create index orders_patient_created_idx on public.orders (patient_id, created_at);
create index orders_prescription_id_idx on public.orders (prescription_id);
create policy "Patient and their doctor read orders" on public.orders
  for select to authenticated
  using (patient_id = (select auth.uid()) or patient_id in (select public.my_patient_ids()));
create policy "Patients place their own orders" on public.orders
  for insert to authenticated with check (patient_id = (select auth.uid()));

create table public.vitals (
  patient_id uuid primary key,
  bpm integer not null,
  temp_c numeric(4, 1) not null,
  spo2 integer not null,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.vitals to authenticated;
grant all on public.vitals to service_role;
alter table public.vitals enable row level security;
create policy "Patient and their doctor read vitals" on public.vitals
  for select to authenticated
  using (patient_id = (select auth.uid()) or patient_id in (select public.my_patient_ids()));
create policy "Patients record their own vitals" on public.vitals
  for insert to authenticated with check (patient_id = (select auth.uid()));
create policy "Patients update their own vitals" on public.vitals
  for update to authenticated
  using (patient_id = (select auth.uid())) with check (patient_id = (select auth.uid()));
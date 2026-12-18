-- Wallet: esquema con RLS. Cada usuario solo ve sus datos.
create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz default now());
create table if not exists public.wallets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, label text not null, kind text not null check (kind in ('evm','solana','btc')), address text not null, count_toward_goal boolean default true, created_at timestamptz default now(), unique(user_id, address));
create table if not exists public.settings (user_id uuid primary key references auth.users(id) on delete cascade, target_usd numeric, milestones jsonb, composition jsonb, privacy boolean default false);
create table if not exists public.snapshots (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, taken_at timestamptz not null default now(), total_cents bigint not null, wallet_cents bigint not null, defi_cents bigint not null, sync_status text not null check (sync_status = 'live'));
create table if not exists public.movements (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, wallet_address text not null, chain_id int not null, tx_hash text not null, log_index int not null, occurred_at timestamptz, direction text, contract text, amount_raw text, unique(user_id, chain_id, tx_hash, log_index));
create table if not exists public.milestone_achievements (user_id uuid not null references auth.users(id) on delete cascade, amount numeric not null, achieved_at timestamptz not null, primary key(user_id, amount));
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.settings enable row level security;
alter table public.snapshots enable row level security;
alter table public.movements enable row level security;
alter table public.milestone_achievements enable row level security;
do $$ declare t text; begin
  foreach t in array array['profiles','wallets','settings','snapshots','movements','milestone_achievements'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    if t = 'profiles' then
      execute format('create policy "own rows" on public.%I for all using (auth.uid() = id) with check (auth.uid() = id)', t);
    else
      execute format('create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    end if;
  end loop;
end $$;

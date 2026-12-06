alter table health_visits add column if not exists injuries text[] not null default '{}';

-- Только после возврата клиентов к предыдущей версии и проверки очередей.
-- Не подменять актуальные данные снимком: в нём нет более позднего прогресса.
-- Копия uw_restore_20261220.saves остаётся в закрытой схеме.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
drop function public.uw_save(uuid, uuid, jsonb);
drop trigger uw_stamp_save on public.saves;
drop function public.uw_stamp_save();
alter table public.saves drop column revision;
commit;

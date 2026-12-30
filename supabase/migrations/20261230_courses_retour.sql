-- Retour arrière de 20261230_courses.sql. ATTENTION : efface la liste des courses.
drop table if exists public.courses;
notify pgrst, 'reload schema';

UPDATE public.permissions
   SET name = 'Delete Courses', description = 'Archive or permanently delete courses', updated_at = now()
 WHERE code = 'courses.delete';
DELETE FROM public.role_permissions WHERE permission_id IN (SELECT id FROM public.permissions WHERE code = 'courses.delete_permanently');
DELETE FROM public.permissions WHERE code = 'courses.delete_permanently';

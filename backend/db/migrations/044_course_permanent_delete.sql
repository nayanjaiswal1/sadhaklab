INSERT INTO public.permissions (code, name, description, module) VALUES
    ('courses.delete_permanently', 'Delete Courses Permanently',
     'Remove an archived course and its lessons for good', 'courses')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
 CROSS JOIN public.permissions p
 WHERE r.is_system AND r.name = 'tenant_admin'
   AND p.code = 'courses.delete_permanently'
ON CONFLICT DO NOTHING;

UPDATE public.permissions
   SET name = 'Archive Courses', description = 'Archive courses and bring them back', updated_at = now()
 WHERE code = 'courses.delete';

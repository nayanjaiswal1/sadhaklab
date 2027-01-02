INSERT INTO public.permissions (code, name, description, module) VALUES
    ('mentoring.manage_booking_policy', 'Manage Booking Policy and Credits',
     'Change the booking rules for the whole organization, create credit packs, and grant, revoke or record paid credits', 'mentoring')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT held.role_id, added.id
  FROM public.role_permissions held
  JOIN public.permissions booking ON booking.id = held.permission_id AND booking.code = 'mentoring.manage_session_booking'
  JOIN public.roles r ON r.id = held.role_id
 CROSS JOIN public.permissions added
 WHERE added.code = 'mentoring.manage_booking_policy'
   AND (NOT r.is_system OR r.name = 'tenant_admin')
ON CONFLICT DO NOTHING;

UPDATE public.permissions
   SET description = 'Schedule group sessions and follow the classes and credits of students', updated_at = now()
 WHERE code = 'mentoring.manage_session_booking';

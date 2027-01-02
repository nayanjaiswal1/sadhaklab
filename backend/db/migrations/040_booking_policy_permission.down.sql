UPDATE public.permissions
   SET description = 'Configure the session booking policy, credit packs, credit grants, and batch sessions', updated_at = now()
 WHERE code = 'mentoring.manage_session_booking';
DELETE FROM public.role_permissions WHERE permission_id IN (SELECT id FROM public.permissions WHERE code = 'mentoring.manage_booking_policy');
DELETE FROM public.permissions WHERE code = 'mentoring.manage_booking_policy';

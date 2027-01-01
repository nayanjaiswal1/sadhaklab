-- Adds dummy rows to every table, reading columns and allowed values from the schema itself.
-- Run through scripts/db-bulk-fill.sh, on a throwaway database only: it drops CHECK constraints.
-- Row i of a table has the id 0000000i-..., so foreign keys point at rows that exist.
CREATE TABLE _lits(tbl oid, col text, lits text[]);
INSERT INTO _lits SELECT c.conrelid, a.attname, (SELECT array_agg(DISTINCT m[1]) FROM regexp_matches(pg_get_constraintdef(c.oid), '''([a-z0-9_ .:-]+)''::text','g') m)
FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
WHERE c.contype='c' AND cardinality(c.conkey)=1 AND pg_get_constraintdef(c.oid) ~ 'ANY|= ''';
CREATE TABLE _idx AS SELECT i.indexrelid::regclass::text nm, pg_get_indexdef(i.indexrelid) def FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' AND NOT i.indisunique AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid=i.indexrelid);
CREATE TABLE _skip(tbl text, err text);
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conrelid::regclass t, conname FROM pg_constraint c JOIN pg_class k ON k.oid=c.conrelid WHERE contype IN ('c','x') AND k.relnamespace='public'::regnamespace AND k.relkind='r' LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I CASCADE', r.t, r.conname); END LOOP;
 FOR r IN SELECT nm FROM _idx LOOP EXECUTE 'DROP INDEX IF EXISTS '||r.nm; END LOOP;
END $$;
CREATE TABLE _g AS SELECT array_agg((lpad(to_hex(i),8,'0')||'-0000-4000-8000-000000000000')::uuid ORDER BY i) a FROM generate_series(1,GREATEST(:big,:small)) i;
CREATE PROCEDURE _fill(big int, small int, part int) LANGUAGE plpgsql AS $$
DECLARE pool uuid[]; t record; c record; cols text; vals text; e text; n int; l text[]; k int; bigs text[] := ARRAY['users','enrollments','module_progress','jobs','job_runs','auth_tokens','refresh_tokens','user_sessions','notifications','messages','group_messages','email_log','email_events','audit_logs','auth_events','srs_items','user_concept_state','concept_attempts','learning_annotations','learning_questions','learning_question_attempts','assessment_attempts','attempt_answers','attempt_events','coding_submissions','coding_problem_submissions','lab_sessions','lab_task_completions','lab_usage_events','xp_events','product_events_daily','work_items','work_item_events','work_item_assignees','course_modules','ai_usage_events','calendar_events','calendar_event_attendees','content_embeddings','concept_sections','entries','tasks','gitlab_commits','lab_ai_interactions','path_items','user_paths','user_topics','paths','org_members','user_stats','questions','group_members'];
BEGIN
 SELECT a INTO pool FROM _g; pool := pool || '{}'::uuid[];
 FOR t IN SELECT c2.oid, c2.relname FROM pg_class c2 WHERE relkind='r' AND relnamespace='public'::regnamespace AND relname NOT IN ('schema_migrations','_lits','_idx','_skip','_g','permissions','roles','role_permissions','calendar_events','content_releases','course_output_questions','course_revision_content','course_bundle_items','course_geo_rules','course_modules','course_sections','lab_bundle_retired','org_auth_config','ppp_factors','project_originality_matches') AND c2.oid::bigint%2=part ORDER BY 2 LOOP
  n := CASE WHEN t.relname = ANY(bigs) THEN big WHEN t.relname IN ('organizations','courses') THEN 300 ELSE small END;
  cols:=''; vals:=''; k:=0;
  FOR c IN SELECT a.attname, a.attnum, format_type(a.atttypid,NULL) ty, ty.typtype tt, a.atttypid,
     EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=t.oid AND i.indisunique AND i.indnkeyatts=1 AND i.indkey[0]=a.attnum) uq
    FROM pg_attribute a JOIN pg_type ty ON ty.oid=a.atttypid WHERE a.attrelid=t.oid AND a.attnum>0 AND NOT attisdropped AND attgenerated='' AND attidentity='' LOOP
   k:=k+1; l:=NULL; SELECT lits INTO l FROM _lits WHERE tbl=t.oid AND col=c.attname LIMIT 1;
   IF c.tt='e' THEN SELECT array_agg(enumlabel::text) INTO l FROM pg_enum WHERE enumtypid=c.atttypid; END IF;
   e := CASE
    WHEN c.attname ~ '^(deleted|archived|revoked|consumed|retired|suspended)_at$' THEN 'CASE WHEN i%20=0 THEN now() END'
    WHEN l IS NOT NULL AND c.ty NOT LIKE '%[]' AND NOT c.uq THEN format('(%L::text[])[1+((i/%s)%%%s)]::%s', l, k, cardinality(l), c.ty)
    WHEN c.ty='uuid' AND c.uq THEN '$1[i]'
    WHEN c.ty='uuid' AND c.attname='org_id' THEN '$1[1+i%300]'
    WHEN c.ty='uuid' AND c.attname='course_id' THEN '$1[1+(i/7)%300]'
    WHEN c.ty='uuid' THEN format('$1[1+(i::bigint*%s)%%%s]', 7919+2*k, small)
    WHEN c.ty='text' AND NOT c.uq AND c.attname ~ '(body|content|markdown|notes|description|transcript)$' THEN '''r''||i||repeat('' lorem ipsum dolor sit'',50)'
    WHEN c.ty IN ('text','character varying','citext') THEN format('%L||%s', c.attname, CASE WHEN c.uq THEN 'i' ELSE 'i%2000' END)
    WHEN c.ty='boolean' THEN format('(i/%s)%%2=0', k)
    WHEN c.ty IN ('integer','bigint','numeric','double precision','real') THEN CASE WHEN c.uq THEN 'i' ELSE 'i%1000' END
    WHEN c.ty='smallint' THEN 'i%100'
    WHEN c.ty LIKE 'timestamp%' THEN format('now()-((i%%5000*%s)%%500)*interval ''1 day''-i*interval ''1 s''', 31+k)
    WHEN c.ty='date' THEN 'current_date-(i%500)'
    WHEN c.ty LIKE 'time%' THEN '''10:00'''
    WHEN c.ty IN ('jsonb','json') THEN '''{}'''
    WHEN c.ty='interval' THEN '''1 hour'''
    WHEN c.ty='bytea' THEN 'decode(md5(i::text),''hex'')'
    WHEN c.ty='inet' THEN '''10.0.0.1'''
    WHEN c.ty LIKE '%[]' THEN '''{}'''
    ELSE NULL END;
   IF e IS NOT NULL THEN cols:=cols||','||quote_ident(c.attname); vals:=vals||','||e; END IF;
  END LOOP;
  BEGIN EXECUTE format('INSERT INTO %I (%s) SELECT %s FROM generate_series(1,%s) i ON CONFLICT DO NOTHING', t.relname, substr(cols,2), substr(vals,2), n) USING pool;
   EXCEPTION WHEN others THEN INSERT INTO _skip VALUES (t.relname, SQLERRM); END;
  COMMIT;
 END LOOP; END $$;

-- Tables the generic generator cannot fill (deferrable keys, JSON shapes, fixed-length codes).
SET session_replication_role=replica; SET synchronous_commit=off;
CREATE OR REPLACE FUNCTION _u(i bigint) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT (lpad(to_hex(i),8,'0')||'-0000-4000-8000-000000000000')::uuid $$;
CREATE TEMP TABLE body AS SELECT string_agg(md5(random()::text),' ') t FROM generate_series(1,320);
INSERT INTO course_sections(id,course_id,title,position) SELECT _u(i),_u(1+i%300),'Section '||i,i/300 FROM generate_series(1,9000) i;
INSERT INTO course_modules(id,course_id,section_id,title,type,position,content_body,estimated_minutes,lab_id)
 SELECT _u(i),_u(1+(1+i%9000)%300),_u(1+i%9000),'Module '||i,(ARRAY['notes','video','lab','coding'])[1+i%4],i/9000,substr(t,1+i%2000)||i,10,_u(1+i%:small) FROM generate_series(1,:big/2) i, body;
INSERT INTO calendar_events(id,org_id,created_by,event_type,title,starts_at,ends_at,recurrence_rule,status,course_id,group_id,visibility)
 SELECT _u(i),_u(1+i%300),_u(1+(i::bigint*7919)%:big),(ARRAY['mentor_session','live_class','deadline','custom','task'])[1+i%5],'Event '||i, d, d+interval '1 hour', CASE WHEN i%50=0 THEN 'FREQ=WEEKLY' END,(ARRAY['scheduled','done','cancelled'])[1+i%3],_u(1+i%300),_u(1+i%:small),'shared'
 FROM (SELECT i, now()-interval '300 days'+i*interval '3 minutes' d FROM generate_series(1,:big) i) x;
INSERT INTO content_releases(id,course_id,seq,digest,manifest,status) SELECT _u(i),_u(1+i%300),i/300+1,'sha256:'||md5(i::text)||md5('x'||i),'{}','verified' FROM generate_series(1,6000) i;
INSERT INTO course_output_questions(id,course_id,org_id,stable_key,position,topic,language,difficulty,prompt,code,expected_output,options,explanation) SELECT _u(i),_u(1+i%300),_u(1+i%300),'k'||i,i/300,'t'||i%20,'go','easy','p','c','o','[]','e' FROM generate_series(1,:small) i;
INSERT INTO course_revision_content(course_id,org_id,content) SELECT _u(i),_u(i),'{}' FROM generate_series(1,300) i;
INSERT INTO course_bundle_items(bundle_id,course_id,position) SELECT _u(1+i/20),_u(1+i%300),i%20 FROM generate_series(1,20000) i;
INSERT INTO course_geo_rules(course_id,country_code,kind) SELECT _u(i),'IN','allow' FROM generate_series(1,300) i;
INSERT INTO org_auth_config(org_id) SELECT _u(i) FROM generate_series(1,300) i;
INSERT INTO ppp_factors(country_code,factor) SELECT chr(65+i%26)||chr(65+(i/26)%26),0.5 FROM generate_series(1,200) i ON CONFLICT DO NOTHING;
INSERT INTO lab_bundle_retired(key,retired_at) SELECT 'k'||i,now() FROM generate_series(1,:small) i;
INSERT INTO project_originality_matches(report_id,team_a_id,file_path_a,file_path_b,similarity) SELECT _u(1+i%:small),_u(1+i%2000),'a'||i,'b'||i,0.9 FROM generate_series(1,:big/2) i;
DROP FUNCTION _u(bigint);

DELETE FROM content_reactions WHERE target_type = 'interview_exp_comment';
ALTER TABLE content_reactions DROP CONSTRAINT content_reactions_target_type_check;
ALTER TABLE content_reactions ADD CONSTRAINT content_reactions_target_type_check
    CHECK (target_type IN ('group_message', 'interview_exp_qna'));

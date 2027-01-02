package interviewexp

import (
	"context"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

func TestVote_SwitchesAndShowsInEveryRead(t *testing.T) {
	pool := testdb.New(t)
	s := NewService(NewRepo(pool))
	ctx := context.Background()

	var userID string
	if err := pool.QueryRow(ctx, `INSERT INTO users (email, name) VALUES ('vote@`+testdomain.Domain+`', 'Vote') RETURNING id`).Scan(&userID); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	post, err := s.CreatePost(ctx, userID, CreatePostRequest{Company: "Vote Co", Position: "Engineer", Title: "Loop"})
	if err != nil {
		t.Fatalf("create post: %v", err)
	}
	qna, err := s.CreateStandaloneQna(ctx, userID, post.ID, CreateQnaRequest{Question: "Why?"})
	if err != nil {
		t.Fatalf("create question: %v", err)
	}
	comment, err := s.CreateComment(ctx, userID, qna.ID, CreateCommentRequest{Content: "Because"})
	if err != nil {
		t.Fatalf("create comment: %v", err)
	}

	for _, value := range []int{1, 1, -1, 0} {
		for targetType, id := range map[string]string{"qna": qna.ID, "comment": comment.ID} {
			if err := s.Vote(ctx, userID, VoteRequest{TargetType: targetType, TargetID: id, Value: value}); err != nil {
				t.Fatalf("vote %d on %s: %v", value, targetType, err)
			}
		}
		detail, err := s.GetPostDetail(ctx, userID, post.ID)
		if err != nil || len(detail.StandaloneQna) != 1 || len(detail.StandaloneQna[0].Comments) != 1 {
			t.Fatalf("post detail = %+v, %v", detail, err)
		}
		q := detail.StandaloneQna[0]
		if c := q.Comments[0]; q.Score != value || q.MyVote != value || c.Score != value || c.MyVote != value {
			t.Fatalf("after vote %d: question %d/%d, comment %d/%d", value, q.Score, q.MyVote, c.Score, c.MyVote)
		}
		company := "Vote Co"
		faq, err := s.ListFaq(ctx, userID, FaqFilter{Company: &company})
		if err != nil || len(faq) != 1 || faq[0].Score != value {
			t.Fatalf("faq after vote %d = %+v, %v", value, faq, err)
		}
	}
}

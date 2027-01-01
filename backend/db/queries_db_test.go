package db_test

import (
	"errors"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/mindforge/backend/internal/testdb"
)

var (
	sqlText      = regexp.MustCompile(`(?is)^\s*(select|insert\s+into|update|delete\s+from|with)\s.*\s(from|into|set|values|select)\s`)
	queryMethods = map[string]bool{"Query": true, "QueryRow": true, "Exec": true, "Queue": true}
)

func TestQueriesMatchSchema(t *testing.T) {
	conn, err := testdb.New(t).Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()

	checked := 0
	err = filepath.WalkDir("../internal", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		fset := token.NewFileSet()
		file, err := parser.ParseFile(fset, path, nil, 0)
		if err != nil {
			return err
		}
		rel := strings.TrimPrefix(filepath.ToSlash(path), "../")
		ast.Inspect(file, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok {
				return true
			}
			sel, ok := call.Fun.(*ast.SelectorExpr)
			if !ok || !queryMethods[sel.Sel.Name] {
				return true
			}
			for _, arg := range call.Args[:min(2, len(call.Args))] {
				lit, ok := arg.(*ast.BasicLit)
				if !ok || lit.Kind != token.STRING {
					continue
				}
				query, err := strconv.Unquote(lit.Value)
				if err != nil || !sqlText.MatchString(query+" ") {
					continue
				}
				checked++
				_, err = conn.Conn().PgConn().Prepare(t.Context(), "", query, nil)
				var pgErr *pgconn.PgError
				if errors.As(err, &pgErr) {
					t.Errorf("%s:%d: %s", rel, fset.Position(lit.Pos()).Line, pgErr.Message)
				} else if err != nil {
					t.Fatalf("%s: %v", rel, err)
				}
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if checked < 1000 {
		t.Errorf("checked only %d queries; the scan no longer finds them", checked)
	}
}

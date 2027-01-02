package coupons

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/nayanjaiswal1/kit/pagination"
)

var codePattern = regexp.MustCompile(`^[A-Z0-9_-]{3,32}$`)

func NormalizeCode(code string) string {
	return strings.ToUpper(strings.TrimSpace(code))
}

type Service struct {
	repo *Repo
}

func NewService(repo *Repo) *Service {
	return &Service{repo: repo}
}

func (s *Service) Validate(ctx context.Context, orgID, userID, courseID, code string, amountCents int) (Coupon, error) {
	return s.repo.Validate(ctx, orgID, userID, courseID, code, amountCents)
}

func (s *Service) ConsumeTx(ctx context.Context, tx pgx.Tx, couponID, userID, purchaseID string, discountCents int) error {
	return s.repo.ConsumeTx(ctx, tx, couponID, userID, purchaseID, discountCents)
}

func (s *Service) Preview(ctx context.Context, orgID, userID, courseID, code string, amountCents int) (Preview, error) {
	c, err := s.repo.Validate(ctx, orgID, userID, courseID, NormalizeCode(code), amountCents)
	if err != nil {
		return Preview{}, fmt.Errorf("coupons.Preview: %w", err)
	}
	discount := DiscountCents(c, amountCents)
	return Preview{
		Code:                c.Code,
		DiscountCents:       discount,
		FinalAmountCents:    amountCents - discount,
		OriginalAmountCents: amountCents,
	}, nil
}

func (s *Service) Create(ctx context.Context, c Coupon, courseIDs []string) (Coupon, error) {
	c.Code = NormalizeCode(c.Code)
	if !codePattern.MatchString(c.Code) {
		return Coupon{}, fmt.Errorf("%w: the code must be 3 to 32 characters: letters, digits, - and _ only", ErrInvalid)
	}
	if c.DiscountType != DiscountTypePercent && c.DiscountType != DiscountTypeFixed {
		return Coupon{}, fmt.Errorf("%w: the discount must be a percent or a fixed amount", ErrInvalid)
	}
	if c.DiscountType == DiscountTypePercent && (c.DiscountValue < 1 || c.DiscountValue > 100) {
		return Coupon{}, fmt.Errorf("%w: a percent discount must be between 1 and 100", ErrInvalid)
	}
	if c.DiscountType == DiscountTypeFixed && c.DiscountValue <= 0 {
		return Coupon{}, fmt.Errorf("%w: a fixed discount must be greater than 0", ErrInvalid)
	}
	if c.MaxDiscountCents != nil && *c.MaxDiscountCents <= 0 {
		return Coupon{}, fmt.Errorf("%w: the discount cap must be above 0, or left blank", ErrInvalid)
	}
	if c.MaxRedemptions != nil && *c.MaxRedemptions <= 0 {
		return Coupon{}, fmt.Errorf("%w: the redemption limit must be above 0, or left blank", ErrInvalid)
	}
	if c.StartsAt != nil && c.ExpiresAt != nil && !c.ExpiresAt.After(*c.StartsAt) {
		return Coupon{}, fmt.Errorf("%w: the coupon must expire after it starts", ErrInvalid)
	}
	if err := validateLimits(c.MinPurchaseCents, c.MaxPerUser); err != nil {
		return Coupon{}, err
	}
	return s.repo.Create(ctx, c, courseIDs)
}

func (s *Service) List(ctx context.Context, orgID string, includeInactive bool, p pagination.Params) (pagination.Page[Coupon], error) {
	return s.repo.List(ctx, orgID, includeInactive, p)
}

func (s *Service) Get(ctx context.Context, orgID, id string) (Coupon, error) {
	return s.repo.Get(ctx, orgID, id)
}

func validateLimits(minPurchaseCents, maxPerUser int) error {
	if minPurchaseCents < 0 {
		return fmt.Errorf("%w: the minimum purchase cannot be negative", ErrInvalid)
	}
	if maxPerUser < 1 {
		return fmt.Errorf("%w: uses per learner must be at least 1", ErrInvalid)
	}
	return nil
}

func (s *Service) Update(ctx context.Context, orgID, id string, u CouponUpdate) (Coupon, error) {
	if u.MaxRedemptions != nil && *u.MaxRedemptions <= 0 {
		return Coupon{}, fmt.Errorf("%w: the redemption limit must be above 0, or left blank", ErrInvalid)
	}
	if u.MaxDiscountCents != nil && *u.MaxDiscountCents <= 0 {
		return Coupon{}, fmt.Errorf("%w: the discount cap must be above 0, or left blank", ErrInvalid)
	}
	if err := validateLimits(u.MinPurchaseCents, u.MaxPerUser); err != nil {
		return Coupon{}, err
	}
	return s.repo.Update(ctx, orgID, id, u)
}

func (s *Service) SetActive(ctx context.Context, orgID, id string, active bool) (Coupon, error) {
	return s.repo.SetActive(ctx, orgID, id, active)
}

func (s *Service) Delete(ctx context.Context, orgID, id string) (Coupon, error) {
	return s.repo.Delete(ctx, orgID, id)
}

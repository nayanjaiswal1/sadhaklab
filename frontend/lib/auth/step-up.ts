export interface StepUp {
  password: string;
  code: string;
}

export interface StepUpFactors {
  password: boolean;
  mfa: boolean;
  email_code: boolean;
}

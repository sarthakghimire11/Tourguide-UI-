const { body, param, validationResult } = require("express-validator");
const { PROFESSIONAL_ROLES } = require("../../features/users/user.model");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const arr = errors.array();
    return res.status(400).json({ success: false, message: arr[0].msg, errors: arr });
  }
  next();
};

const passwordRule = () =>
  body("password")
    .isString().withMessage("Password is required")
    .isLength({ max: 128 }).withMessage("Password is too long")
    .isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
    .withMessage("Password must be at least 8 characters and include upper/lowercase, a number, and a symbol");

const emailRule = () => body("email").isString().bail().isEmail().withMessage("A valid email is required").normalizeEmail();

const signupRules = [
  body("firstName").isString().trim().notEmpty().withMessage("First name is required").isLength({ max: 60 }),
  body("lastName").isString().trim().notEmpty().withMessage("Last name is required").isLength({ max: 60 }),
  emailRule(),
  passwordRule(),
  body("confirmPassword").custom((value, { req }) => {
    if (value !== req.body.password) throw new Error("Passwords do not match");
    return true;
  }),
  body("role").optional().isIn(["user", ...PROFESSIONAL_ROLES]).withMessage("Invalid role selection"),
  body("panNumber")
    .if((value, { req }) => PROFESSIONAL_ROLES.includes(req.body.role))
    .isString().trim().notEmpty().withMessage("PAN number is required for professional accounts")
    .isLength({ max: 30 }),
];

const loginRules = [emailRule(), body("password").isString().notEmpty().withMessage("Password is required")];
const otpRules = [emailRule(), body("otp").isString().matches(/^\d{6}$/).withMessage("OTP must be 6 digits")];
const emailOnlyRules = [emailRule()];
const resetPasswordRules = [
  emailRule(),
  body("token").isString().isLength({ min: 20, max: 200 }).withMessage("A reset token is required"),
  passwordRule(),
];
const mongoIdParam = (name = "id") => param(name).isMongoId().withMessage(`Invalid ${name}`);

module.exports = {
  handleValidation, signupRules, loginRules, otpRules, emailOnlyRules, resetPasswordRules, mongoIdParam,
};

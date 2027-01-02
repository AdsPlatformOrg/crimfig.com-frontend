import type { Locale } from '../../../../shared/ui/localization/locale';
import type { AuthEntryProblem, PasswordRequirement } from './auth-entry';

export type AuthEntryCopy = {
  signInTitle: string;
  signUpTitle: string;
  signInSubtitle: string;
  signUpSubtitle: string;
  emailLabel: string;
  passwordLabel: string;
  forgotPassword: string;
  signInButton: string;
  signingInButton: string;
  createAccountButton: string;
  creatingAccountButton: string;
  alreadyHaveAccount: string;
  newToCrimFig: string;
  accountCreatedTitle: string;
  accountCreated: string;
  alreadySignedIn: string;
  continueSignedIn: string;
  otherAccount: string;
  backToSignIn: string;
  needHelp: string;
  emailMissing: string;
  emailInvalid: string;
  passwordMissing: string;
  newPasswordMissing: string;
  passwordGuidance: string;
  passwordNeeds: string;
  passwordRequirements: Record<PasswordRequirement, string>;
  problems: Record<AuthEntryProblem, string>;
  genericError: string;
  /** PLAN-0233. Saved as proof of consent, so change it with NEWS_WORDS in the backend. */
  news: { question: string; note: string; yes: string; no: string; missing: string };
};

const EN: AuthEntryCopy = {
  needHelp: 'Need help?',
  signInTitle: 'Sign in',
  signUpTitle: 'Create account',
  signInSubtitle: 'Welcome back to CRIMFIG.',
  signUpSubtitle: 'One account for CRIMFIG Ads and Billing.',
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  forgotPassword: 'Forgot password?',
  signInButton: 'Sign in',
  signingInButton: 'Signing in…',
  createAccountButton: 'Create account',
  creatingAccountButton: 'Creating account…',
  alreadyHaveAccount: 'Already have an account?',
  newToCrimFig: 'New to CRIMFIG?',
  alreadySignedIn: 'You are already signed in.',
  continueSignedIn: 'Continue',
  otherAccount: 'Or sign in with another account:',
  accountCreatedTitle: 'Check your email',
  accountCreated: 'Account created. You can sign in now. We are sending you an email. Open the link in it to confirm your address before you add money.',
  backToSignIn: 'Back to sign in',
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Enter a full email address, such as name@example.com.',
  passwordMissing: 'Enter your password.',
  newPasswordMissing: 'Choose a password.',
  passwordGuidance: 'Use at least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character such as ! or #.',
  passwordNeeds: 'Your password still needs: {list}.',
  passwordRequirements: {
    length: 'at least 8 characters',
    tooLong: '128 characters or fewer',
    upper: 'an uppercase letter',
    lower: 'a lowercase letter',
    number: 'a number',
    special: 'a special character, such as ! or #',
  },
  problems: {
    credentials: 'The email address or password is incorrect. Check both and try again, or reset your password.',
    suspended: 'This account is suspended. Contact support.',
    exists: 'An account with this email address already exists. Sign in instead, or use another email address.',
    rejected: 'We could not accept these details. Check your email address and password.',
    limited: 'Too many attempts. Please wait before trying again.',
    unavailable: 'The service is temporarily unavailable. Please try again.',
    unconfirmed: 'This could not be confirmed. Please try again.',
  },
  genericError: 'Unable to connect. Please try again.',
  news: { question: 'Get CRIMFIG news and tips by email?', note: 'We send it through Mailchimp, in the United States.', yes: 'Yes', no: 'No', missing: 'Choose Yes or No.' },
};

const FR: AuthEntryCopy = {
  needHelp: 'Besoin d’aide ?',
  signInTitle: 'Se connecter',
  signUpTitle: 'Créer un compte',
  signInSubtitle: 'Bon retour sur CRIMFIG.',
  signUpSubtitle: 'Un seul compte pour CRIMFIG Ads et Billing.',
  emailLabel: 'Adresse e-mail',
  passwordLabel: 'Mot de passe',
  forgotPassword: 'Mot de passe oublié ?',
  signInButton: 'Se connecter',
  signingInButton: 'Connexion…',
  createAccountButton: 'Créer un compte',
  creatingAccountButton: 'Création du compte…',
  alreadyHaveAccount: 'Vous avez déjà un compte ?',
  newToCrimFig: 'Nouveau sur CRIMFIG ?',
  alreadySignedIn: 'Vous êtes déjà connecté.',
  continueSignedIn: 'Continuer',
  otherAccount: 'Ou connectez-vous avec un autre compte :',
  accountCreatedTitle: 'Consultez vos e-mails',
  accountCreated: 'Compte créé. Vous pouvez vous connecter. Nous vous envoyons un e-mail. Ouvrez le lien qu’il contient pour confirmer votre adresse avant d’ajouter de l’argent.',
  backToSignIn: 'Retour à la connexion',
  emailMissing: 'Saisissez votre adresse e-mail.',
  emailInvalid: 'Saisissez une adresse e-mail complète, comme nom@exemple.com.',
  passwordMissing: 'Saisissez votre mot de passe.',
  newPasswordMissing: 'Choisissez un mot de passe.',
  passwordGuidance: 'Utilisez au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un caractère spécial comme ! ou #.',
  passwordNeeds: 'Il manque à votre mot de passe : {list}.',
  passwordRequirements: {
    length: 'au moins 8 caractères',
    tooLong: 'une longueur de 128 caractères maximum',
    upper: 'une lettre majuscule',
    lower: 'une lettre minuscule',
    number: 'un chiffre',
    special: 'un caractère spécial, comme ! ou #',
  },
  problems: {
    credentials: 'L’adresse e-mail ou le mot de passe est incorrect. Vérifiez les deux et réessayez, ou réinitialisez votre mot de passe.',
    suspended: 'Ce compte est suspendu. Contactez l’assistance.',
    exists: 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez une autre adresse.',
    rejected: 'Ces informations n’ont pas été acceptées. Vérifiez votre adresse e-mail et votre mot de passe.',
    limited: 'Trop de tentatives. Veuillez patienter avant de réessayer.',
    unavailable: 'Le service est temporairement indisponible. Veuillez réessayer.',
    unconfirmed: 'Impossible de confirmer. Veuillez réessayer.',
  },
  genericError: 'Connexion impossible. Veuillez réessayer.',
  news: { question: 'Recevoir les actualités et conseils de CRIMFIG par e-mail ?', note: 'Nous les envoyons via Mailchimp, aux États-Unis.', yes: 'Oui', no: 'Non', missing: 'Choisissez Oui ou Non.' },
};

const ES: AuthEntryCopy = {
  signInTitle: 'Iniciar sesión',
  signUpTitle: 'Crear cuenta',
  signInSubtitle: 'Bienvenido de nuevo a CRIMFIG.',
  signUpSubtitle: 'Una sola cuenta para CRIMFIG Ads y Billing.',
  emailLabel: 'Correo electrónico',
  passwordLabel: 'Contraseña',
  needHelp: '¿Necesitas ayuda?',
  forgotPassword: '¿Olvidaste tu contraseña?',
  signInButton: 'Iniciar sesión',
  signingInButton: 'Iniciando sesión…',
  createAccountButton: 'Crear cuenta',
  creatingAccountButton: 'Creando cuenta…',
  alreadyHaveAccount: '¿Ya tienes una cuenta?',
  newToCrimFig: '¿Nuevo en CRIMFIG?',
  alreadySignedIn: 'Ya has iniciado sesión.',
  continueSignedIn: 'Continuar',
  otherAccount: 'O inicia sesión con otra cuenta:',
  accountCreatedTitle: 'Revisa tu correo',
  accountCreated: 'Cuenta creada. Ya puedes iniciar sesión. Te estamos enviando un correo. Abre su enlace para confirmar tu dirección antes de añadir dinero.',
  backToSignIn: 'Volver a iniciar sesión',
  emailMissing: 'Ingresa tu correo electrónico.',
  emailInvalid: 'Ingresa un correo electrónico completo, como nombre@ejemplo.com.',
  passwordMissing: 'Ingresa tu contraseña.',
  newPasswordMissing: 'Elige una contraseña.',
  passwordGuidance: 'Usa al menos 8 caracteres, con una mayúscula, una minúscula, un número y un carácter especial como ! o #.',
  passwordNeeds: 'A tu contraseña le falta: {list}.',
  passwordRequirements: {
    length: 'al menos 8 caracteres',
    tooLong: 'una longitud máxima de 128 caracteres',
    upper: 'una letra mayúscula',
    lower: 'una letra minúscula',
    number: 'un número',
    special: 'un carácter especial, como ! o #',
  },
  problems: {
    credentials: 'El correo electrónico o la contraseña no son correctos. Revisa ambos e inténtalo de nuevo, o restablece tu contraseña.',
    suspended: 'Esta cuenta está suspendida. Contacta con soporte.',
    exists: 'Ya existe una cuenta con este correo electrónico. Inicia sesión o usa otro correo.',
    rejected: 'No pudimos aceptar estos datos. Revisa tu correo electrónico y tu contraseña.',
    limited: 'Demasiados intentos. Espera antes de volver a intentarlo.',
    unavailable: 'El servicio no está disponible temporalmente. Inténtalo de nuevo.',
    unconfirmed: 'No se pudo confirmar. Inténtalo de nuevo.',
  },
  genericError: 'No se pudo conectar. Inténtalo de nuevo.',
  news: { question: '¿Quieres recibir noticias y consejos de CRIMFIG por correo?', note: 'Los enviamos a través de Mailchimp, en Estados Unidos.', yes: 'Sí', no: 'No', missing: 'Elige Sí o No.' },
};

const AUTH_ENTRY_COPY: Partial<Record<Locale, AuthEntryCopy>> = {
  en: EN,
  fr: FR,
  es: ES,
};

export function getAuthEntryCopy(locale: Locale): AuthEntryCopy {
  return AUTH_ENTRY_COPY[locale] ?? EN;
}

export type ForgotPasswordCopy = {
  sendAgain: string;
  rememberPassword: string;
  failedError: string;
  title: string;
  subtitle: string;
  emailLabel: string;
  emailPlaceholder: string;
  sentMessage: string;
  backToSignIn: string;
  sending: string;
  sendLink: string;
};

const FORGOT_PASSWORD_COPY: Partial<Record<Locale, ForgotPasswordCopy>> = {
  en: {
    title: 'Reset your password',
    subtitle: 'Enter your email and we will send you a link.',
    emailLabel: 'Email address',
    emailPlaceholder: 'name@example.com',
    sentMessage: 'If this email has a CRIMFIG account, we sent it a link. Check your inbox and spam folder.',
    backToSignIn: 'Back to sign in',
    sending: 'Sending…',
    sendLink: 'Send link',
    sendAgain: 'Send a new link',
    rememberPassword: 'Remember your password?',
    failedError: 'We could not send the link. Please try again.',
  },
  fr: {
    title: 'Réinitialiser le mot de passe',
    subtitle: 'Saisissez votre e-mail pour recevoir un lien de réinitialisation',
    emailLabel: 'Adresse e-mail',
    emailPlaceholder: 'nom@exemple.com',
    sentMessage: 'Si un compte existe avec cet e-mail, un lien de réinitialisation a été envoyé. Veuillez vérifier votre boîte de réception.',
    backToSignIn: 'Retour à la connexion',
    sending: 'Envoi…',
    sendLink: 'Envoyer le lien',
    sendAgain: 'Envoyer un nouveau lien',
    rememberPassword: 'Vous vous souvenez de votre mot de passe ?',
    failedError: 'Nous n’avons pas pu envoyer le lien. Veuillez réessayer.',
  },
  es: {
    title: 'Restablecer contraseña',
    subtitle: 'Ingresa tu correo para recibir un enlace de restablecimiento',
    emailLabel: 'Correo electrónico',
    emailPlaceholder: 'nombre@ejemplo.com',
    sentMessage: 'Si existe una cuenta con este correo, se ha enviado un enlace de restablecimiento. Revisa tu bandeja de entrada.',
    backToSignIn: 'Volver a iniciar sesión',
    sending: 'Enviando…',
    sendLink: 'Enviar enlace',
    sendAgain: 'Enviar un nuevo enlace',
    rememberPassword: '¿Recuerdas tu contraseña?',
    failedError: 'No pudimos enviar el enlace. Inténtalo de nuevo.',
  },
};

export function getForgotPasswordCopy(locale: Locale): ForgotPasswordCopy {
  return FORGOT_PASSWORD_COPY[locale] ?? FORGOT_PASSWORD_COPY.en!;
}

export type MfaChallengeCopy = Record<'title' | 'subtitle' | 'codeLabel' | 'codeHelp' | 'enterCode' | 'verify' | 'verifying' | 'loading' | 'expiredError' | 'lostAccess' | 'lostHelp' | 'requestReset' | 'resetRequested' | 'backToSignIn'
  | 'emailSubtitle' | 'emailCodeLabel' | 'emailCodeHelp' | 'emailEnterCode' | 'emailSending' | 'emailSent' | 'emailSend' | 'emailResend' | 'useEmail' | 'useApp' | 'useBackup' | 'backupSubtitle' | 'backupLabel' | 'backupHelp' | 'enterBackup', string>;

const MFA_CHALLENGE_COPY: Partial<Record<Locale, MfaChallengeCopy>> = {
  en: {
    title: 'Enter your sign-in code',
    subtitle: 'Open your authenticator app and enter the code for CRIMFIG.',
    codeLabel: 'Sign-in code',
    codeHelp: 'Use the 6-digit code your app shows now.',
    enterCode: 'Enter the 6-digit code from your app.',
    verify: 'Continue',
    verifying: 'Checking…',
    loading: 'Loading…',
    expiredError: 'Your sign-in expired. Sign in again.',
    lostAccess: 'I can’t use my authenticator app',
    lostHelp: 'Use a backup code if you have one. Otherwise ask for a reset. An administrator will check it is you first. After a reset, you must wait 48 hours before you can approve withdrawals.',
    requestReset: 'Ask for a reset',
    resetRequested: 'Your request was sent. An administrator will check it is you before the reset.',
    backToSignIn: 'Back to sign in',
    emailSubtitle: 'Enter the 6-digit code we emailed you.',
    emailCodeLabel: '6-digit code',
    emailCodeHelp: 'It can take a minute to arrive. Check your spam folder too.',
    emailEnterCode: 'Enter the 6-digit code from the email.',
    emailSending: 'Sending your code…',
    emailSent: 'We sent a code to {email}.',
    emailSend: 'Send me a code',
    emailResend: 'Send a new code',
    useEmail: 'Email me a code instead',
    useApp: 'Use my authenticator app instead',
    useBackup: 'Use a backup code',
    backupSubtitle: 'Enter one of the backup codes you saved.',
    backupLabel: 'Backup code',
    backupHelp: 'It has 8 letters and numbers. Each one works once.',
    enterBackup: 'Enter all 8 characters of the backup code.',
  },
  fr: {
    title: 'Saisissez votre code de connexion',
    subtitle: 'Ouvrez votre application d’authentification et saisissez le code pour CRIMFIG.',
    codeLabel: 'Code de connexion',
    codeHelp: 'Utilisez le code à 6 chiffres affiché dans votre application.',
    enterCode: 'Saisissez le code à 6 chiffres de votre application.',
    verify: 'Continuer',
    verifying: 'Vérification…',
    loading: 'Chargement…',
    expiredError: 'Votre connexion a expiré. Connectez-vous à nouveau.',
    lostAccess: 'Je ne peux pas utiliser mon application',
    lostHelp: 'Utilisez un code de secours si vous en avez un. Sinon, demandez une réinitialisation. Un administrateur vérifiera d’abord votre identité. Ensuite, vous devrez attendre 48 heures avant de pouvoir approuver des retraits.',
    requestReset: 'Demander une réinitialisation',
    resetRequested: 'Votre demande a été envoyée. Un administrateur vérifiera votre identité avant la réinitialisation.',
    backToSignIn: 'Retour à la connexion',
    emailSubtitle: 'Saisissez le code à 6 chiffres envoyé par e-mail.',
    emailCodeLabel: 'Code à 6 chiffres',
    emailCodeHelp: 'La réception peut prendre une minute. Vérifiez aussi vos courriers indésirables.',
    emailEnterCode: 'Saisissez le code à 6 chiffres reçu par e-mail.',
    emailSending: 'Envoi de votre code…',
    emailSent: 'Nous avons envoyé un code à {email}.',
    emailSend: 'M’envoyer un code',
    emailResend: 'Envoyer un nouveau code',
    useEmail: 'Recevoir un code par e-mail',
    useApp: 'Utiliser mon application d’authentification',
    useBackup: 'Utiliser un code de secours',
    backupSubtitle: 'Saisissez l’un des codes de secours que vous avez enregistrés.',
    backupLabel: 'Code de secours',
    backupHelp: 'Il contient 8 lettres et chiffres. Chaque code fonctionne une seule fois.',
    enterBackup: 'Saisissez les 8 caractères du code de secours.',
  },
  es: {
    title: 'Ingresa tu código de acceso',
    subtitle: 'Abre tu aplicación de autenticación e ingresa el código de CRIMFIG.',
    codeLabel: 'Código de acceso',
    codeHelp: 'Usa el código de 6 dígitos que muestra tu aplicación.',
    enterCode: 'Ingresa el código de 6 dígitos de tu aplicación.',
    verify: 'Continuar',
    verifying: 'Comprobando…',
    loading: 'Cargando…',
    expiredError: 'Tu inicio de sesión expiró. Inicia sesión de nuevo.',
    lostAccess: 'No puedo usar mi aplicación de autenticación',
    lostHelp: 'Usa un código de respaldo si tienes uno. Si no, pide un restablecimiento. Un administrador comprobará primero que eres tú. Después, debes esperar 48 horas para poder aprobar retiros.',
    requestReset: 'Pedir un restablecimiento',
    resetRequested: 'Tu solicitud fue enviada. Un administrador comprobará que eres tú antes del restablecimiento.',
    backToSignIn: 'Volver a iniciar sesión',
    emailSubtitle: 'Ingresa el código de 6 dígitos que te enviamos por correo.',
    emailCodeLabel: 'Código de 6 dígitos',
    emailCodeHelp: 'Puede tardar un minuto en llegar. Revisa también el correo no deseado.',
    emailEnterCode: 'Ingresa el código de 6 dígitos del correo.',
    emailSending: 'Enviando tu código…',
    emailSent: 'Enviamos un código a {email}.',
    emailSend: 'Enviarme un código',
    emailResend: 'Enviar un código nuevo',
    useEmail: 'Recibir un código por correo',
    useApp: 'Usar mi aplicación de autenticación',
    useBackup: 'Usar un código de respaldo',
    backupSubtitle: 'Ingresa uno de los códigos de respaldo que guardaste.',
    backupLabel: 'Código de respaldo',
    backupHelp: 'Tiene 8 letras y números. Cada uno funciona una sola vez.',
    enterBackup: 'Ingresa los 8 caracteres del código de respaldo.',
  },
};

export type MfaProblemCopy = Record<'expired' | 'code' | 'password' | 'limited' | 'exists' | 'restart' | 'unavailable'
  | 'emailCode' | 'emailWait' | 'emailLimit' | 'emailNotSent' | 'emailUnavailable', string>;

const MFA_PROBLEM_COPY: Partial<Record<Locale, MfaProblemCopy>> = {
  en: {
    expired: 'Your session expired. Sign in again.',
    code: 'That code was not accepted. Wait for a new code and try again.',
    password: 'That password was not accepted.',
    limited: 'Too many attempts. Wait 15 minutes, then try again.',
    exists: 'Two-step sign-in is already on. Refresh this page.',
    restart: 'Setup expired. Start again.',
    unavailable: 'This could not be confirmed. Please try again.',
    emailCode: 'That code is wrong or has expired. Use the newest email, or send a new code.',
    emailWait: 'Wait a minute before asking for another code.',
    emailLimit: 'You asked for too many codes. Wait 15 minutes, then try again.',
    emailNotSent: 'We could not send your code. Wait a minute, then try again.',
    emailUnavailable: 'This account cannot use an emailed code. Sign in again.',
  },
  fr: {
    expired: 'Votre session a expiré. Connectez-vous à nouveau.',
    code: 'Ce code n’a pas été accepté. Attendez un nouveau code et réessayez.',
    password: 'Ce mot de passe n’a pas été accepté.',
    limited: 'Trop de tentatives. Attendez 15 minutes, puis réessayez.',
    exists: 'La connexion en deux étapes est déjà activée. Actualisez cette page.',
    restart: 'La configuration a expiré. Recommencez.',
    unavailable: 'Impossible de confirmer. Veuillez réessayer.',
    emailCode: 'Ce code est incorrect ou a expiré. Utilisez l’e-mail le plus récent ou envoyez un nouveau code.',
    emailWait: 'Attendez une minute avant de demander un autre code.',
    emailLimit: 'Vous avez demandé trop de codes. Attendez 15 minutes, puis réessayez.',
    emailNotSent: 'Nous n’avons pas pu envoyer votre code. Attendez une minute, puis réessayez.',
    emailUnavailable: 'Ce compte ne peut pas utiliser un code par e-mail. Connectez-vous à nouveau.',
  },
  es: {
    expired: 'Tu sesión expiró. Inicia sesión de nuevo.',
    code: 'Ese código no fue aceptado. Espera un código nuevo e inténtalo otra vez.',
    password: 'Esa contraseña no fue aceptada.',
    limited: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.',
    exists: 'La verificación en dos pasos ya está activada. Actualiza esta página.',
    restart: 'La configuración expiró. Empieza de nuevo.',
    unavailable: 'No se pudo confirmar. Inténtalo de nuevo.',
    emailCode: 'Ese código es incorrecto o ha caducado. Usa el correo más reciente o envía un código nuevo.',
    emailWait: 'Espera un minuto antes de pedir otro código.',
    emailLimit: 'Pediste demasiados códigos. Espera 15 minutos e inténtalo de nuevo.',
    emailNotSent: 'No pudimos enviar tu código. Espera un minuto e inténtalo de nuevo.',
    emailUnavailable: 'Esta cuenta no puede usar un código por correo. Inicia sesión de nuevo.',
  },
};

export type MfaSettingsCopy = Record<'loading' | 'retry' | 'on' | 'off' | 'notAvailable' | 'codesLeft' | 'approvalsFrom' | 'setUp' | 'turnOff' | 'password' | 'next' | 'cancel' | 'working' | 'scan' | 'qrAlt' | 'manual' | 'code' | 'codeHelp' | 'confirm' | 'turnedOn' | 'saveCodes' | 'backupCodes' | 'savedCheck' | 'done' | 'offWarning', string>;

const MFA_SETTINGS_COPY: Partial<Record<Locale, MfaSettingsCopy>> = {
  en: {
    loading: 'Loading…',
    retry: 'Try again',
    on: 'Two-step sign-in is on.',
    off: 'Two-step sign-in is off.',
    notAvailable: 'You do not need an authenticator app. Only CRIMFIG administrators use one.',
    codesLeft: 'Backup codes left: {count}',
    approvalsFrom: 'You can approve withdrawals with this app from',
    setUp: 'Set up',
    turnOff: 'Turn off',
    password: 'Your password',
    next: 'Next',
    cancel: 'Cancel',
    working: 'Please wait…',
    scan: 'Scan this code with your authenticator app.',
    qrAlt: 'Setup code for your authenticator app',
    manual: 'Can’t scan it? Enter this key in the app:',
    code: 'Code from the app',
    codeHelp: 'Enter the 6-digit code the app shows now.',
    confirm: 'Turn on',
    turnedOn: 'Two-step sign-in is on.',
    saveCodes: 'Save these backup codes now. Each one signs you in once if you lose your app. We will not show them again.',
    backupCodes: 'Backup codes',
    savedCheck: 'I saved my backup codes',
    done: 'Done',
    offWarning: 'Your account will be protected by your password only, and you will not be able to approve withdrawals.',
  },
  fr: {
    loading: 'Chargement…',
    retry: 'Réessayer',
    on: 'La connexion en deux étapes est activée.',
    off: 'La connexion en deux étapes est désactivée.',
    notAvailable: 'Vous n’avez pas besoin d’une application d’authentification. Seuls les administrateurs de CRIMFIG en utilisent une.',
    codesLeft: 'Codes de secours restants : {count}',
    approvalsFrom: 'Vous pourrez approuver des retraits avec cette application à partir du',
    setUp: 'Configurer',
    turnOff: 'Désactiver',
    password: 'Votre mot de passe',
    next: 'Suivant',
    cancel: 'Annuler',
    working: 'Veuillez patienter…',
    scan: 'Scannez ce code avec votre application d’authentification.',
    qrAlt: 'Code de configuration pour votre application d’authentification',
    manual: 'Impossible de le scanner ? Saisissez cette clé dans l’application :',
    code: 'Code de l’application',
    codeHelp: 'Saisissez le code à 6 chiffres affiché dans l’application.',
    confirm: 'Activer',
    turnedOn: 'La connexion en deux étapes est activée.',
    saveCodes: 'Enregistrez ces codes de secours maintenant. Chacun permet une seule connexion si vous perdez votre application. Ils ne seront plus affichés.',
    backupCodes: 'Codes de secours',
    savedCheck: 'J’ai enregistré mes codes de secours',
    done: 'Terminé',
    offWarning: 'Votre compte sera protégé uniquement par votre mot de passe et vous ne pourrez plus approuver de retraits.',
  },
  es: {
    loading: 'Cargando…',
    retry: 'Reintentar',
    on: 'La verificación en dos pasos está activada.',
    off: 'La verificación en dos pasos está desactivada.',
    notAvailable: 'No necesitas una aplicación de autenticación. Solo la usan los administradores de CRIMFIG.',
    codesLeft: 'Códigos de respaldo restantes: {count}',
    approvalsFrom: 'Podrás aprobar retiros con esta aplicación a partir del',
    setUp: 'Configurar',
    turnOff: 'Desactivar',
    password: 'Tu contraseña',
    next: 'Siguiente',
    cancel: 'Cancelar',
    working: 'Espera…',
    scan: 'Escanea este código con tu aplicación de autenticación.',
    qrAlt: 'Código de configuración para tu aplicación de autenticación',
    manual: '¿No puedes escanearlo? Ingresa esta clave en la aplicación:',
    code: 'Código de la aplicación',
    codeHelp: 'Ingresa el código de 6 dígitos que muestra la aplicación.',
    confirm: 'Activar',
    turnedOn: 'La verificación en dos pasos está activada.',
    saveCodes: 'Guarda estos códigos de respaldo ahora. Cada uno permite iniciar sesión una vez si pierdes tu aplicación. No los volveremos a mostrar.',
    backupCodes: 'Códigos de respaldo',
    savedCheck: 'Guardé mis códigos de respaldo',
    done: 'Listo',
    offWarning: 'Tu cuenta estará protegida solo por tu contraseña y no podrás aprobar retiros.',
  },
};

export function getMfaProblemCopy(locale: Locale): MfaProblemCopy {
  return MFA_PROBLEM_COPY[locale] ?? MFA_PROBLEM_COPY.en!;
}

export function getMfaSettingsCopy(locale: Locale): MfaSettingsCopy {
  return MFA_SETTINGS_COPY[locale] ?? MFA_SETTINGS_COPY.en!;
}

export function getMfaChallengeCopy(locale: Locale): MfaChallengeCopy {
  return MFA_CHALLENGE_COPY[locale] ?? MFA_CHALLENGE_COPY.en!;
}

export type ResetPasswordCopy = {
  confirmPasswordLabel: string;
  save: string;
  saving: string;
  title: string;
  subtitle: string;
  mismatchError: string;
  missingTokenError: string;
  failedError: string;
  successMessage: string;
  signInNow: string;
  newPasswordLabel: string;
};

const RESET_PASSWORD_COPY: Partial<Record<Locale, ResetPasswordCopy>> = {
  en: {
    title: 'Choose a new password',
    subtitle: 'For your CRIMFIG account.',
    mismatchError: 'The two passwords do not match.',
    missingTokenError: 'This link does not work or has expired. Ask for a new one.',
    failedError: 'We could not change your password. Please try again.',
    successMessage: 'Your password is changed. You can sign in with it now.',
    signInNow: 'Sign in',
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'New password again',
    save: 'Save password',
    saving: 'Saving…',
  },
  fr: {
    title: 'Créer un nouveau mot de passe',
    subtitle: 'Définissez un mot de passe sécurisé pour votre compte CRIMFIG',
    mismatchError: 'Les mots de passe ne correspondent pas',
    missingTokenError: 'Ce lien ne fonctionne pas ou a expiré. Demandez-en un nouveau.',
    failedError: 'Échec de la réinitialisation du mot de passe',
    successMessage: 'Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.',
    signInNow: 'Se connecter',
    newPasswordLabel: 'Nouveau mot de passe',
    confirmPasswordLabel: 'Nouveau mot de passe, encore une fois',
    save: 'Enregistrer le mot de passe',
    saving: 'Enregistrement…',
  },
  es: {
    title: 'Crear nueva contraseña',
    subtitle: 'Establece una contraseña segura para tu cuenta de CRIMFIG',
    mismatchError: 'Las contraseñas no coinciden',
    missingTokenError: 'Este enlace no funciona o ha caducado. Solicita uno nuevo.',
    failedError: 'Error al restablecer la contraseña',
    successMessage: 'Tu contraseña se ha restablecido correctamente. Ya puedes iniciar sesión.',
    signInNow: 'Iniciar sesión',
    newPasswordLabel: 'Nueva contraseña',
    confirmPasswordLabel: 'Repite la nueva contraseña',
    save: 'Guardar contraseña',
    saving: 'Guardando…',
  },
};

export function getResetPasswordCopy(locale: Locale): ResetPasswordCopy {
  return RESET_PASSWORD_COPY[locale] ?? RESET_PASSWORD_COPY.en!;
}

export type VerifyEmailCopy = Record<'title' | 'verifying' | 'missingToken' | 'confirmed' | 'invalid' | 'failed' | 'tryAgain' | 'sendLink' | 'sending'
  | 'sent' | 'wait' | 'limit' | 'signin' | 'error' | 'continue' | 'signInButton', string>;

const VERIFY_EMAIL_COPY: Partial<Record<Locale, VerifyEmailCopy>> = {
  en: {
    title: 'Confirm your email',
    verifying: 'Confirming your email…',
    missingToken: 'Open the link in the email we sent you. If you cannot find it, sign in and ask for a new one.',
    confirmed: 'Your email is confirmed. You can now add money and run ads.',
    invalid: 'This link has expired or does not work. Ask for a new one below.',
    failed: 'We could not check this link. Check your connection and try again.',
    tryAgain: 'Try again',
    sendLink: 'Send a new link',
    sending: 'Sending…',
    sent: 'A new link is on its way to your email. It should arrive within a few minutes and works for 24 hours.',
    wait: 'We sent a link less than a minute ago. Check your email, then try again if it has not arrived.',
    limit: 'You have asked for several links. Use the newest one, or try again in an hour.',
    signin: 'Sign in first, then ask for a new link.',
    error: 'We could not send a new link. Please try again.',
    continue: 'Continue',
    signInButton: 'Sign in',
  },
  fr: {
    title: 'Confirmez votre e-mail',
    verifying: 'Confirmation de votre e-mail…',
    missingToken: 'Ouvrez le lien dans l’e-mail que nous vous avons envoyé. Si vous ne le trouvez pas, connectez-vous et demandez-en un nouveau.',
    confirmed: 'Votre e-mail est confirmé. Vous pouvez maintenant ajouter de l’argent et diffuser des annonces.',
    invalid: 'Ce lien a expiré ou ne fonctionne pas. Demandez-en un nouveau ci-dessous.',
    failed: 'Nous n’avons pas pu vérifier ce lien. Vérifiez votre connexion et réessayez.',
    tryAgain: 'Réessayer',
    sendLink: 'Envoyer un nouveau lien',
    sending: 'Envoi…',
    sent: 'Un nouveau lien est en route vers votre e-mail. Il devrait arriver dans quelques minutes et fonctionne pendant 24 heures.',
    wait: 'Nous avons envoyé un lien il y a moins d’une minute. Consultez vos e-mails, puis réessayez s’il n’est pas arrivé.',
    limit: 'Vous avez demandé plusieurs liens. Utilisez le plus récent ou réessayez dans une heure.',
    signin: 'Connectez-vous d’abord, puis demandez un nouveau lien.',
    error: 'Nous n’avons pas pu envoyer de nouveau lien. Veuillez réessayer.',
    continue: 'Continuer',
    signInButton: 'Se connecter',
  },
  es: {
    title: 'Confirma tu correo',
    verifying: 'Confirmando tu correo…',
    missingToken: 'Abre el enlace del correo que te enviamos. Si no lo encuentras, inicia sesión y pide uno nuevo.',
    confirmed: 'Tu correo está confirmado. Ya puedes añadir dinero y mostrar anuncios.',
    invalid: 'Este enlace ha caducado o no funciona. Pide uno nuevo abajo.',
    failed: 'No pudimos comprobar este enlace. Revisa tu conexión e inténtalo de nuevo.',
    tryAgain: 'Intentar de nuevo',
    sendLink: 'Enviar un nuevo enlace',
    sending: 'Enviando…',
    sent: 'Un nuevo enlace está en camino a tu correo. Debería llegar en unos minutos y funciona durante 24 horas.',
    wait: 'Enviamos un enlace hace menos de un minuto. Revisa tu correo y vuelve a intentarlo si no ha llegado.',
    limit: 'Has pedido varios enlaces. Usa el más reciente o inténtalo de nuevo en una hora.',
    signin: 'Inicia sesión primero y después pide un nuevo enlace.',
    error: 'No pudimos enviar un nuevo enlace. Inténtalo de nuevo.',
    continue: 'Continuar',
    signInButton: 'Iniciar sesión',
  },
};

export function getVerifyEmailCopy(locale: Locale): VerifyEmailCopy {
  return VERIFY_EMAIL_COPY[locale] ?? VERIFY_EMAIL_COPY.en!;
}

export type AuthDashboardCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  ssoTitle: string;
  ssoBadge: string;
  ssoDesc: string;
  ssoLink: string;
  mfaTitle: string;
  mfaSub: string;
  mfaDesc: string;
  mfaLink: string;
  appsTitle: string;
  appsSub: string;
};

const AUTH_DASHBOARD_COPY: Partial<Record<Locale, AuthDashboardCopy>> = {
  en: {
    eyebrow: 'Your account',
    title: 'Account overview',
    subtitle: 'Your sign-in, your security and the CRIMFIG apps you use.',
    ssoTitle: 'Your sign-in',
    ssoBadge: 'Signed in',
    ssoDesc: 'You are signed in on this browser. One account works for Ads and Billing.',
    ssoLink: 'See this session →',
    mfaTitle: 'Two-step sign-in',
    mfaSub: 'Authenticator app',
    mfaDesc: 'Add a code from an app on your phone when you sign in. See in Security if it is on.',
    mfaLink: 'Open Security →',
    appsTitle: 'Your apps',
    appsSub: 'One account',
  },
  fr: {
    eyebrow: 'Votre compte',
    title: 'Aperçu du compte',
    subtitle: 'Votre connexion, votre sécurité et les applications CRIMFIG que vous utilisez.',
    ssoTitle: 'Votre connexion',
    ssoBadge: 'Connecté',
    ssoDesc: 'Vous êtes connecté sur ce navigateur. Un seul compte suffit pour Ads et Billing.',
    ssoLink: 'Voir cette session →',
    mfaTitle: 'Connexion en deux étapes',
    mfaSub: 'Application d’authentification',
    mfaDesc: 'Ajoutez un code d’une application de votre téléphone à la connexion. Voyez dans Sécurité si elle est activée.',
    mfaLink: 'Voir les paramètres de sécurité →',
    appsTitle: 'Vos applications',
    appsSub: 'Un seul compte',
  },
  es: {
    eyebrow: 'Tu cuenta',
    title: 'Resumen de la cuenta',
    subtitle: 'Tu inicio de sesión, tu seguridad y las aplicaciones de CRIMFIG que usas.',
    ssoTitle: 'Tu inicio de sesión',
    ssoBadge: 'Sesión iniciada',
    ssoDesc: 'Has iniciado sesión en este navegador. Una sola cuenta sirve para Ads y Billing.',
    ssoLink: 'Ver esta sesión →',
    mfaTitle: 'Inicio en dos pasos',
    mfaSub: 'Aplicación autenticadora',
    mfaDesc: 'Añade un código de una aplicación de tu teléfono al iniciar sesión. Mira en Seguridad si está activado.',
    mfaLink: 'Revisar ajustes de seguridad →',
    appsTitle: 'Tus aplicaciones',
    appsSub: 'Una sola cuenta',
  },
};

export function getAuthDashboardCopy(locale: Locale): AuthDashboardCopy {
  return AUTH_DASHBOARD_COPY[locale] ?? AUTH_DASHBOARD_COPY.en!;
}

export type ConnectedAppsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  connectedBadge: string;
  adsTitle: string;
  adsDesc: string;
  adsLaunch: string;
  billingTitle: string;
  billingDesc: string;
  billingLaunch: string;
};

const CONNECTED_APPS_COPY: Partial<Record<Locale, ConnectedAppsCopy>> = {
  en: {
    eyebrow: 'Your account',
    title: 'Connected apps',
    subtitle: 'The CRIMFIG apps you can open with this account.',
    connectedBadge: 'Connected',
    adsTitle: 'CRIMFIG Ads & Publishing',
    adsDesc: 'Run your ads, or earn from your website.',
    adsLaunch: 'Open Ads',
    billingTitle: 'CRIMFIG Billing',
    billingDesc: 'Add money, withdraw and see your payments.',
    billingLaunch: 'Open Billing',
  },
  fr: {
    eyebrow: 'Votre compte',
    title: 'Applications connectées',
    subtitle: 'Les applications CRIMFIG que vous pouvez ouvrir avec ce compte.',
    connectedBadge: 'Connecté',
    adsTitle: 'CRIMFIG Ads & Publishing',
    adsDesc: 'Diffusez vos annonces ou gagnez de l’argent avec votre site.',
    adsLaunch: 'Ouvrir Ads',
    billingTitle: 'CRIMFIG Billing',
    billingDesc: 'Ajoutez de l’argent, retirez-le et consultez vos paiements.',
    billingLaunch: 'Ouvrir Billing',
  },
  es: {
    eyebrow: 'Tu cuenta',
    title: 'Aplicaciones conectadas',
    subtitle: 'Las aplicaciones de CRIMFIG que puedes abrir con esta cuenta.',
    connectedBadge: 'Conectado',
    adsTitle: 'CRIMFIG Ads & Publishing',
    adsDesc: 'Publica tus anuncios o gana dinero con tu sitio web.',
    adsLaunch: 'Abrir Ads',
    billingTitle: 'CRIMFIG Billing',
    billingDesc: 'Añade dinero, retíralo y consulta tus pagos.',
    billingLaunch: 'Abrir Billing',
  },
};

export function getConnectedAppsCopy(locale: Locale): ConnectedAppsCopy {
  return CONNECTED_APPS_COPY[locale] ?? CONNECTED_APPS_COPY.en!;
}

export type SessionsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  currentBrowser: string;
  thisDevice: string;
  activeNow: string;
  sessionDesc: string;
};

const SESSIONS_COPY: Partial<Record<Locale, SessionsCopy>> = {
  en: {
    eyebrow: 'Your account',
    title: 'Your session',
    subtitle: 'The browser you are signed in on now.',
    currentBrowser: 'Current Web Browser',
    thisDevice: 'This Device',
    activeNow: 'Active now',
    sessionDesc: 'If this is a shared computer, sign out when you finish.',
  },
  fr: {
    eyebrow: 'Votre compte',
    title: 'Votre session',
    subtitle: 'Le navigateur sur lequel vous êtes connecté en ce moment.',
    currentBrowser: 'Navigateur web actuel',
    thisDevice: 'Cet appareil',
    activeNow: 'Actif maintenant',
    sessionDesc: 'Sur un ordinateur partagé, déconnectez-vous quand vous avez terminé.',
  },
  es: {
    eyebrow: 'Tu cuenta',
    title: 'Tu sesión',
    subtitle: 'El navegador en el que tienes la sesión iniciada ahora.',
    currentBrowser: 'Navegador web actual',
    thisDevice: 'Este dispositivo',
    activeNow: 'Activa ahora',
    sessionDesc: 'Si es un ordenador compartido, cierra la sesión al terminar.',
  },
};

export function getSessionsCopy(locale: Locale): SessionsCopy {
  return SESSIONS_COPY[locale] ?? SESSIONS_COPY.en!;
}

export type OrganizationCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  workspaceTitle: string;
  activeSeat: string;
  workspaceDesc: string;
  comingSoon: string;
  orgComingSoonNote: string;
};

const ORGANIZATION_COPY: Partial<Record<Locale, OrganizationCopy>> = {
  en: {
    eyebrow: 'Your team',
    title: 'Team members',
    subtitle: 'Shared team workspaces and member invitations for CRIMFIG accounts.',
    workspaceTitle: 'Personal Workspace',
    activeSeat: 'Team invitations coming soon',
    workspaceDesc: 'Role-based teammate management across advertiser campaigns, reviews, and publisher properties is being finalized.',
    comingSoon: 'Coming soon',
    orgComingSoonNote: 'Team workspace creation and member invitations are currently disabled and coming soon.',
  },
  fr: {
    eyebrow: 'Votre équipe',
    title: 'Organisation et membres de l’équipe',
    subtitle: 'Espaces d’équipe partagés et invitations pour vos comptes CRIMFIG.',
    workspaceTitle: 'Espace personnel',
    activeSeat: 'Invitations d’équipe bientôt disponibles',
    workspaceDesc: 'La gestion des collaborateurs par rôle sur les campagnes et sites éditeurs est en cours de finalisation.',
    comingSoon: 'Bientôt disponible',
    orgComingSoonNote: 'La création d’espace d’équipe et les invitations sont désactivées et bientôt disponibles.',
  },
  es: {
    eyebrow: 'Tu equipo',
    title: 'Organización y miembros del equipo',
    subtitle: 'Espacios compartidos e invitaciones de equipo para tus cuentas de CRIMFIG.',
    workspaceTitle: 'Espacio personal',
    activeSeat: 'Invitaciones de equipo próximamente',
    workspaceDesc: 'La administración de colaboradores por rol para campañas y propiedades está en preparación.',
    comingSoon: 'Próximamente',
    orgComingSoonNote: 'La creación de espacios de equipo y el envío de invitaciones están deshabilitados y llegarán próximamente.',
  },
};

export function getOrganizationCopy(locale: Locale): OrganizationCopy {
  return ORGANIZATION_COPY[locale] ?? ORGANIZATION_COPY.en!;
}

export type SecuritySettingsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  passwordTitle: string;
  passwordDesc: string;
  changePassword: string;
  mfaTitle: string;
  mfaDesc: string;
};

const SECURITY_SETTINGS_COPY: Partial<Record<Locale, SecuritySettingsCopy>> = {
  en: {
    eyebrow: 'Your account',
    title: 'Security',
    subtitle: 'Manage your password and two-step sign-in.',
    passwordTitle: 'Account Password',
    passwordDesc: 'Choose a strong, unique password with at least 8 characters, numbers, and symbols.',
    changePassword: 'Change Password',
    mfaTitle: 'Two-step sign-in',
    mfaDesc: 'Administrators enter a code from an authenticator app when they sign in with a password, and to approve withdrawals.',
  },
  fr: {
    eyebrow: 'Votre compte',
    title: 'Sécurité',
    subtitle: 'Gérez votre mot de passe et la connexion en deux étapes.',
    passwordTitle: 'Mot de passe du compte',
    passwordDesc: 'Choisissez un mot de passe fort et unique d’au moins 8 caractères, avec chiffres et symboles.',
    changePassword: 'Changer le mot de passe',
    mfaTitle: 'Connexion en deux étapes',
    mfaDesc: 'Les administrateurs saisissent un code d’une application d’authentification pour se connecter avec un mot de passe et pour approuver les retraits.',
  },
  es: {
    eyebrow: 'Tu cuenta',
    title: 'Seguridad',
    subtitle: 'Administra tu contraseña y la verificación en dos pasos.',
    passwordTitle: 'Contraseña de la cuenta',
    passwordDesc: 'Elige una contraseña segura y única con al menos 8 caracteres, números y símbolos.',
    changePassword: 'Cambiar contraseña',
    mfaTitle: 'Verificación en dos pasos',
    mfaDesc: 'Los administradores ingresan un código de una aplicación de autenticación al iniciar sesión con contraseña y para aprobar retiros.',
  },
};

export function getSecuritySettingsCopy(locale: Locale): SecuritySettingsCopy {
  return SECURITY_SETTINGS_COPY[locale] ?? SECURITY_SETTINGS_COPY.en!;
}

export type ProfileCopy = {
  artworkAttribution: string;
  viewFullAttribution: string;
  originalAssetPack: string;
  cc0License: string;
  avatarAttributionTitle: string;
  closeAttribution: string;
  source: string;
  artist: string;
  license: string;
  modifications: string;
  timeZone: Record<'title' | 'help' | 'automatic' | 'save' | 'saving' | 'saved' | 'saveFailed' | 'loading' | 'loadFailed' | 'retry', string>;
};

const PROFILE_COPY: Partial<Record<Locale, ProfileCopy>> = {
  en: {
    artworkAttribution: 'Attribution',
    viewFullAttribution: 'Details',
    originalAssetPack: 'OpenGameArt source',
    cc0License: 'CC0 1.0 license',
    avatarAttributionTitle: 'Avatar artwork attribution',
    closeAttribution: 'Close attribution',
    source: 'Source',
    artist: 'Artist',
    license: 'License',
    modifications: 'Modifications',
    timeZone: {
      title: 'Time zone',
      help: 'Choose the time zone for dates and times in your account. Automatic follows the device you are using.',
      automatic: 'Automatic, this device',
      save: 'Save time zone',
      saving: 'Saving…',
      saved: 'Your time zone has been saved.',
      saveFailed: 'Your time zone could not be saved. Try again.',
      loading: 'Loading your time zone…',
      loadFailed: 'Your time zone could not be loaded.',
      retry: 'Try again',
    },
  },
  fr: {
    artworkAttribution: 'Attribution',
    viewFullAttribution: 'Détails',
    originalAssetPack: 'Source OpenGameArt',
    cc0License: 'Licence CC0 1.0',
    avatarAttributionTitle: 'Attribution de l’illustration d’avatar',
    closeAttribution: 'Fermer l’attribution',
    source: 'Source',
    artist: 'Artiste',
    license: 'Licence',
    modifications: 'Modifications',
    timeZone: {
      title: 'Fuseau horaire',
      help: 'Choisissez le fuseau horaire des dates et heures de votre compte. Le mode automatique suit l’appareil utilisé.',
      automatic: 'Automatique, cet appareil',
      save: 'Enregistrer le fuseau horaire',
      saving: 'Enregistrement…',
      saved: 'Votre fuseau horaire a été enregistré.',
      saveFailed: 'Votre fuseau horaire n’a pas pu être enregistré. Réessayez.',
      loading: 'Chargement de votre fuseau horaire…',
      loadFailed: 'Votre fuseau horaire n’a pas pu être chargé.',
      retry: 'Réessayer',
    },
  },
  es: {
    artworkAttribution: 'Atribución',
    viewFullAttribution: 'Detalles',
    originalAssetPack: 'Fuente OpenGameArt',
    cc0License: 'Licencia CC0 1.0',
    avatarAttributionTitle: 'Atribución de la ilustración del avatar',
    closeAttribution: 'Cerrar atribución',
    source: 'Fuente',
    artist: 'Artista',
    license: 'Licencia',
    modifications: 'Modificaciones',
    timeZone: {
      title: 'Zona horaria',
      help: 'Elige la zona horaria de las fechas y horas de tu cuenta. El modo automático usa la del dispositivo.',
      automatic: 'Automática, este dispositivo',
      save: 'Guardar zona horaria',
      saving: 'Guardando…',
      saved: 'Tu zona horaria se ha guardado.',
      saveFailed: 'No se pudo guardar tu zona horaria. Inténtalo de nuevo.',
      loading: 'Cargando tu zona horaria…',
      loadFailed: 'No se pudo cargar tu zona horaria.',
      retry: 'Reintentar',
    },
  },
};

export function getProfileCopy(locale: Locale): ProfileCopy {
  return PROFILE_COPY[locale] ?? PROFILE_COPY.en!;
}

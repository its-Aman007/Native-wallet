import { useSignIn } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../../constants/colors";
import { styles } from "../../../assets/styles/auth.styles";

const STEPS = {
  EMAIL: "email",
  CODE: "code",
  PASSWORD: "password",
};

export default function ForgotPasswordScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const [step, setStep] = useState(STEPS.EMAIL);
  const [emailAddress, setEmailAddress] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isSubmitting = fetchStatus === "fetching";

  const getErrorMessage = (err, fallback) =>
    err?.errors?.[0]?.longMessage ||
    err?.errors?.[0]?.message ||
    err?.message ||
    fallback;

  const sendResetCode = async () => {
    const email = emailAddress.trim();
    if (!email) {
      setError("Enter the email address linked to your account.");
      return;
    }

    setError("");
    setNotice("");
    try {
      const { error: createError } = await signIn.create({ identifier: email });
      if (createError) throw createError;

      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendError) throw sendError;

      setStep(STEPS.CODE);
      setNotice(`A password reset code was sent to ${email}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send a password reset code."));
    }
  };

  const resendResetCode = async () => {
    setError("");
    setNotice("");
    try {
      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendError) throw sendError;
      setNotice(`A new password reset code was sent to ${emailAddress.trim()}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to resend the password reset code."));
    }
  };

  const verifyResetCode = async () => {
    const code = verificationCode.trim();
    if (!code) {
      setError("Enter the verification code from your email.");
      return;
    }

    setError("");
    setNotice("");
    try {
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({ code });
      if (verifyError) throw verifyError;

      setStep(STEPS.PASSWORD);
      setNotice("Email verified. Choose a new password.");
    } catch (err) {
      setError(getErrorMessage(err, "That verification code could not be verified."));
    }
  };

  const updatePassword = async () => {
    if (newPassword.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setError("");
    setNotice("");
    try {
      const { error: passwordError } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
        signOutOfOtherSessions: true,
      });
      if (passwordError) throw passwordError;

      if (signIn.status === "complete") {
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) throw finalizeError;
        router.replace("/");
        return;
      }

      setError(`Password updated, but sign-in needs another step (${signIn.status}).`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update your password."));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Reset Password</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={20} color={COLORS.expense} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError("")}>
              <Ionicons name="close" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        ) : null}
        {notice ? <Text style={styles.footerText}>{notice}</Text> : null}

        {step === STEPS.EMAIL ? (
          <>
            <Text style={styles.footerText}>Enter your account email to receive a reset code.</Text>
            <TextInput
              style={styles.input}
              value={emailAddress}
              placeholder="Enter email"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setEmailAddress}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              editable={!isSubmitting}
            />
            <TouchableOpacity
              style={[styles.button, isSubmitting && { opacity: 0.6 }]}
              onPress={sendResetCode}
              disabled={isSubmitting}
            >
              <Text style={styles.buttonText}>
                {isSubmitting ? "Sending code..." : "Send reset code"}
              </Text>
            </TouchableOpacity>
          </>
        ) : null}

        {step === STEPS.CODE ? (
          <>
            <Text style={styles.footerText}>Enter the code sent to your email.</Text>
            <TextInput
              style={styles.verificationInput}
              value={verificationCode}
              placeholder="Verification code"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setVerificationCode}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              editable={!isSubmitting}
            />
            <TouchableOpacity
              style={[styles.button, isSubmitting && { opacity: 0.6 }]}
              onPress={verifyResetCode}
              disabled={isSubmitting}
            >
              <Text style={styles.buttonText}>
                {isSubmitting ? "Verifying..." : "Verify code"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={resendResetCode}
              disabled={isSubmitting}
              style={{ alignSelf: "center", marginBottom: 16 }}
            >
              <Text style={styles.linkText}>Resend code</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {step === STEPS.PASSWORD ? (
          <>
            <TextInput
              style={styles.input}
              value={newPassword}
              placeholder="New password"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="new-password"
              editable={!isSubmitting}
            />
            <TextInput
              style={styles.input}
              value={confirmPassword}
              placeholder="Confirm new password"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              editable={!isSubmitting}
            />
            <TouchableOpacity
              style={[styles.button, isSubmitting && { opacity: 0.6 }]}
              onPress={updatePassword}
              disabled={isSubmitting}
            >
              <Text style={styles.buttonText}>
                {isSubmitting ? "Updating password..." : "Update password"}
              </Text>
            </TouchableOpacity>
          </>
        ) : null}

        <Link href="/sign-in" asChild>
          <TouchableOpacity style={{ alignSelf: "center", marginTop: 8 }}>
            <Text style={styles.linkText}>Back to sign in</Text>
          </TouchableOpacity>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

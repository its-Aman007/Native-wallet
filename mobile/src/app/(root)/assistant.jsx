import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser,useAuth } from "@clerk/expo";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { API_URL } from "../../../constants/api";
import { COLORS } from "../../../constants/colors";
import { useTransactions } from "../../../hooks/useTransactions";

const STARTER_QUESTIONS = [
  "How much did I spend recently?",
  "Which category costs me the most?",
];

export default function AssistantScreen() {
  const router = useRouter();
  const { user } = useUser();
  const {getToken} = useAuth()
  const { transactions, summary, loadData } = useTransactions(user?.id);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Hi! I can help you understand your spending and wallet activity.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef(null);


  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isSending]);

 
const sendMessage = async (value = question) => {
  const text = value.trim();

  if (!text || isSending) return;

  if (!user?.id) {
    setMessages((current) => [
      ...current,
      {
        role: "assistant",
        content: "Please sign in again to use the wallet assistant.",
      },
    ]);
    return;
  }

  const history = messages
    .filter((message) => message.role !== "system")
    .slice(-8);

  setMessages((current) => [
    ...current,
    { role: "user", content: text },
  ]);

  setQuestion("");
  setIsSending(true);

  try {
    // Get the authenticated Clerk session token
    const token = await getToken();

    if (!token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    // Send the request to your backend
    const response = await fetch(`${API_URL}/assistant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: text,
        history,
      }),
    });

    const responseText = await response.text();

    let data = {};

    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        data = {};
      }
    }

    if (!response.ok) {
      const errorMessage =
        response.status === 401
          ? "Your session is invalid or expired. Please sign in again."
          : response.status === 404
          ? "Assistant endpoint not found. Please check your backend deployment."
          : data.error || `Assistant error (${response.status}).`;

      setMessages((current) => [
        ...current,
        { role: "assistant", content: errorMessage },
      ]);

      return;
    }

    if (typeof data.answer !== "string" || !data.answer.trim()) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: "The assistant returned an empty reply. Please try again.",
        },
      ]);
      return;
    }

    setMessages((current) => [
      ...current,
      { role: "assistant", content: data.answer },
    ]);
  } catch (error) {
    console.error("Wallet assistant request failed:", error);

    setMessages((current) => [
      ...current,
      {
        role: "assistant",
        content:
          error instanceof Error
            ? error.message
            : "The assistant couldn't reply. Please try again.",
      },
    ]);
  } finally {
    setIsSending(false);
  }
};


  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={12}
    >
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleGroup}>
          <View style={styles.assistantIcon}>
            <Ionicons name="sparkles" size={17} color={COLORS.white} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Wallet assistant</Text>
            <Text style={styles.headerSubtitle}>Ask about your transactions</Text>
          </View>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.privacyNote}>
        <Ionicons name="information-circle-outline" size={16} color={COLORS.textLight} />
        <Text style={styles.privacyText}>
          Your question and recent transactions are sent to the configured AI provider. Don&apos;t
          include passwords or card details.
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.messages}
        contentContainerStyle={styles.messageContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((message, index) => {
          const mine = message.role === "user";
          return (
            <View
              key={`${message.role}-${index}`}
              style={[styles.messageRow, mine && styles.messageRowMine]}
            >
              {!mine && (
                <View style={styles.messageAvatar}>
                  <Ionicons name="sparkles" size={13} color={COLORS.primary} />
                </View>
              )}
              <View style={[styles.bubble, mine ? styles.userBubble : styles.assistantBubble]}>
                <Text style={[styles.messageText, mine && styles.userMessageText]}>
                  {message.content}
                </Text>
              </View>
            </View>
          );
        })}
        {isSending && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.loadingText}>Thinking...</Text>
          </View>
        )}
        {messages.length === 1 && (
          <View style={styles.suggestions}>
            {STARTER_QUESTIONS.map((item) => (
              <TouchableOpacity
                key={item}
                style={styles.suggestion}
                onPress={() => sendMessage(item)}
              >
                <Text style={styles.suggestionText}>{item}</Text>
                <Ionicons name="arrow-up" size={15} color={COLORS.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          accessibilityLabel="Ask the wallet assistant"
          style={styles.input}
          placeholder="Ask a question..."
          placeholderTextColor={COLORS.muted}
          value={question}
          onChangeText={setQuestion}
          onSubmitEditing={() => sendMessage()}
          returnKeyType="send"
          editable={!isSending}
          maxLength={1000}
        />
        <TouchableOpacity
          accessibilityLabel="Send question"
          style={[styles.sendButton, (!question.trim() || isSending) && styles.sendDisabled]}
          onPress={() => sendMessage()}
          disabled={!question.trim() || isSending}
        >
          <Ionicons name="arrow-up" size={20} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitleGroup: { flexDirection: "row", alignItems: "center", gap: 10 },
  assistantIcon: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  headerSubtitle: { color: COLORS.textLight, fontSize: 10, marginTop: 3 },
  headerSpacer: { width: 22 },
  privacyNote: {
    flexDirection: "row",
    gap: 7,
    alignItems: "flex-start",
    paddingHorizontal: 17,
    paddingVertical: 11,
    backgroundColor: COLORS.card,
  },
  privacyText: { flex: 1, color: COLORS.textLight, fontSize: 10, lineHeight: 14 },
  messages: { flex: 1 },
  messageContent: { padding: 16, paddingBottom: 20 },
  messageRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: 14 },
  messageRowMine: { justifyContent: "flex-end" },
  messageAvatar: {
    width: 25,
    height: 25,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },
  bubble: { maxWidth: "82%", paddingHorizontal: 13, paddingVertical: 11, borderRadius: 15 },
  assistantBubble: { backgroundColor: COLORS.card, borderBottomLeftRadius: 4 },
  userBubble: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  messageText: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  userMessageText: { color: COLORS.white },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 32, paddingVertical: 6 },
  loadingText: { color: COLORS.textLight, fontSize: 11 },
  suggestions: { gap: 8, marginTop: 7, marginLeft: 32 },
  suggestion: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
  },
  suggestionText: { color: COLORS.text, fontSize: 12 },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 12,
    paddingBottom: 15,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    color: COLORS.text,
    backgroundColor: COLORS.card,
    borderRadius: 13,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  sendButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: COLORS.primary,
  },
  sendDisabled: { opacity: 0.45 },
};

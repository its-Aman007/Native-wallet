import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function CreateGroupScreen() {
  const { getToken } = useAuth();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  async function create() {
    if (!name.trim()) return Alert.alert("Missing name", "Enter a group name.");
    setLoading(true);
    try {
      const data = await apiRequest(getToken, "/split/groups", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
      router.replace({
        pathname: "/(root)/invite-members",
        params: {
          groupId: data.group.id,
          groupName: data.group.name,
          inviteCode: data.group.invite_code,
        },
      });
    } catch (error) {
      Alert.alert("Could not create group", error.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <Text style={styles.title}>Create a group</Text>
      <Text style={styles.subtitle}>Add a name for the trip, dinner or shared event.</Text>
      <Text style={styles.label}>Group name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Dinner with friends" placeholderTextColor={COLORS.textLight} />
      <TouchableOpacity style={styles.button} onPress={create} disabled={loading}><Text style={styles.buttonText}>{loading ? "Creating..." : "Create group"}</Text></TouchableOpacity>
    </View>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background, padding: 18 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, marginTop: 5, marginBottom: 22 },
  label: { color: COLORS.textLight, fontSize: 12, marginBottom: 8 },
  input: { height: 52, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, paddingHorizontal: 13, backgroundColor: COLORS.card },
  button: { height: 52, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginTop: 18 },
  buttonText: { color: COLORS.white, fontWeight: "700" },
};

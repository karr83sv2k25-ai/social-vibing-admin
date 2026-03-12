import React, { useState, useEffect } from "react";
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { s } from "../styles/styles";
import { C } from "../components/Theme";
import { firebaseApp } from "../firebaseConfig";
import { getFirestore, doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

export default function ManageCoAdminsScreen({ navigation, route }) {
  const communityId = route?.params?.communityId;
  const communityName = route?.params?.communityName;
  const currentAdminId = route?.params?.currentAdminId;

  const [coAdmins, setCoAdmins] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("current"); // 'current' | 'add'

  useEffect(() => {
    if (communityId) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [communityId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const communityDoc = await getDoc(doc(db, "communities", communityId));
      if (!communityDoc.exists()) {
        Alert.alert("Error", "Community not found");
        setLoading(false);
        return;
      }

      const communityData = communityDoc.data();
      const adminIds = communityData.adminIds || [];
      const membersArray = communityData.members || [];

      // Fetch user details for co-admins
      const coAdminData = await Promise.all(
        adminIds.map(async (uid) => {
          try {
            const userDoc = await getDoc(doc(db, "users", uid));
            const userData = userDoc.exists() ? userDoc.data() : {};
            return {
              userId: uid,
              displayName:
                userData.displayName ||
                userData.username ||
                userData.name ||
                `User ${uid.substring(0, 8)}`,
              photoURL:
                userData.photoURL ||
                userData.profilePicture ||
                userData.profileImage ||
                null,
            };
          } catch {
            return { userId: uid, displayName: `User ${uid.substring(0, 8)}`, photoURL: null };
          }
        })
      );

      // Fetch user details for non-admin, non-owner regular members
      const regularMemberIds = membersArray.filter(
        (uid) => uid !== currentAdminId && !adminIds.includes(uid)
      );
      const membersData = await Promise.all(
        regularMemberIds.map(async (uid) => {
          try {
            const userDoc = await getDoc(doc(db, "users", uid));
            const userData = userDoc.exists() ? userDoc.data() : {};
            return {
              userId: uid,
              displayName:
                userData.displayName ||
                userData.username ||
                userData.name ||
                `User ${uid.substring(0, 8)}`,
              photoURL:
                userData.photoURL ||
                userData.profilePicture ||
                userData.profileImage ||
                null,
            };
          } catch {
            return { userId: uid, displayName: `User ${uid.substring(0, 8)}`, photoURL: null };
          }
        })
      );

      setCoAdmins(coAdminData);
      setMembers(membersData);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching data:", error);
      Alert.alert("Error", `Failed to load data: ${error.message}`);
      setLoading(false);
    }
  };

  const handlePromote = async (member) => {
    if (coAdmins.length >= 20) {
      Alert.alert("Limit Reached", "A community may only have 20 Co-Admins.");
      return;
    }
    Alert.alert(
      "Promote to Co-Admin",
      `Promote ${member.displayName} to Co-Admin?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Promote",
          onPress: async () => {
            try {
              await updateDoc(doc(db, "communities", communityId), {
                adminIds: arrayUnion(member.userId),
              });
              await fetchData();
              Alert.alert("Success", `${member.displayName} is now a Co-Admin.`);
            } catch (error) {
              Alert.alert("Error", `Failed to promote: ${error.message}`);
            }
          },
        },
      ]
    );
  };

  const handleRemove = async (member) => {
    Alert.alert(
      "Remove Co-Admin",
      `Remove ${member.displayName} as Co-Admin?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await updateDoc(doc(db, "communities", communityId), {
                adminIds: arrayRemove(member.userId),
              });
              await fetchData();
              Alert.alert("Success", `${member.displayName} removed as Co-Admin.`);
            } catch (error) {
              Alert.alert("Error", `Failed to remove: ${error.message}`);
            }
          },
        },
      ]
    );
  };

  const UserRow = ({ user, actionLabel, actionColor, onAction }) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: C.card,
        borderRadius: 12,
        padding: 12,
        marginHorizontal: 16,
        marginVertical: 5,
      }}
    >
      {user.photoURL ? (
        <Image
          source={{ uri: user.photoURL }}
          style={{ width: 46, height: 46, borderRadius: 23 }}
        />
      ) : (
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: "#333",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Ionicons name="person" size={22} color="#888" />
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>
          {user.displayName}
        </Text>
        <Text style={{ color: "#666", fontSize: 11, marginTop: 2 }}>
          {user.userId.substring(0, 16)}...
        </Text>
      </View>
      <TouchableOpacity
        onPress={onAction}
        style={{
          backgroundColor: actionColor,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 8,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );

  const searchLower = searchQuery.toLowerCase();
  const filteredCoAdmins = coAdmins.filter((u) =>
    u.displayName.toLowerCase().includes(searchLower)
  );
  const filteredMembers = members.filter((u) =>
    u.displayName.toLowerCase().includes(searchLower)
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#4A90E2" />
        <Text style={{ color: "#888", marginTop: 12 }}>Loading...</Text>
      </View>
    );
  }

  if (!communityId) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center", alignItems: "center", padding: 32 }}>
        <Text style={{ color: "#888", fontSize: 16, textAlign: "center" }}>
          No community selected. Please select a community from the Admin Portal first.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>👨‍💼 Manage Co-Admins</Text>
      </View>

      {/* Community Info */}
      <View style={{ marginHorizontal: 16, marginTop: 12, marginBottom: 8, padding: 14, backgroundColor: C.card, borderRadius: 12 }}>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: "600" }}>{communityName || communityId}</Text>
        <Text style={{ color: "#888", fontSize: 12, marginTop: 2 }}>
          {coAdmins.length}/20 Co-Admins
        </Text>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 10 }}>
        {[{ key: "current", label: `Current (${coAdmins.length})` }, { key: "add", label: `Add from Members (${members.length})` }].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => { setActiveTab(tab.key); setSearchQuery(""); }}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: "center",
              borderBottomWidth: 2,
              borderBottomColor: activeTab === tab.key ? "#4A90E2" : "transparent",
            }}
          >
            <Text style={{ color: activeTab === tab.key ? "#4A90E2" : "#888", fontWeight: "700", fontSize: 13 }}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search..."
          placeholderTextColor="#888"
          style={{ backgroundColor: C.card, color: C.text, padding: 10, borderRadius: 10, fontSize: 14 }}
        />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {activeTab === "current" ? (
          filteredCoAdmins.length === 0 ? (
            <View style={{ padding: 40, alignItems: "center" }}>
              <Text style={{ color: "#888", fontSize: 15 }}>
                {searchQuery ? "No co-admins match your search" : "No co-admins yet"}
              </Text>
            </View>
          ) : (
            filteredCoAdmins.map((user) => (
              <UserRow
                key={user.userId}
                user={user}
                actionLabel="Remove"
                actionColor="#C0392B"
                onAction={() => handleRemove(user)}
              />
            ))
          )
        ) : (
          filteredMembers.length === 0 ? (
            <View style={{ padding: 40, alignItems: "center" }}>
              <Text style={{ color: "#888", fontSize: 15 }}>
                {searchQuery ? "No members match your search" : "No regular members found"}
              </Text>
            </View>
          ) : (
            filteredMembers.map((user) => (
              <UserRow
                key={user.userId}
                user={user}
                actionLabel="Promote"
                actionColor="#2980B9"
                onAction={() => handlePromote(user)}
              />
            ))
          )
        )}
      </ScrollView>
    </View>
  );
}

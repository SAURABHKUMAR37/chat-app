import { createContext, useEffect, useRef, useState } from "react";
import { auth, db, logout } from "../config/firebase";
import { doc, getDoc, updateDoc, onSnapshot } from "firebase/firestore";
import { useNavigate } from "react-router-dom";

export const AppContext = createContext();

const AppContextProvider = (props) => {
  const navigate = useNavigate();

  const [userData, setUserData] = useState(null);
  const [chatData, setChatData] = useState([]);
  const [messagesId, setMessagesId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatUser, setChatUser] = useState(null);

  const intervalRef = useRef(null);

  const loadUserData = async (uid) => {
    try {
      const userRef = doc(db, "users", uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        return;
      }

      const data = userSnap.data();
      setUserData(data);

      if (data.avatar && data.name) {
        navigate("/chat");
      } else {
        navigate("/profile");
      }

      await updateDoc(userRef, {
        lastSeen: Date.now(),
      });

      // keep only ONE interval running (old code created a new one on every login)
      if (intervalRef.current) clearInterval(intervalRef.current);

      intervalRef.current = setInterval(async () => {
        if (auth.currentUser) {
          await updateDoc(userRef, {
            lastSeen: Date.now(),
          });
        }
      }, 60000);
    } catch (error) {
      console.log(error);
    }
  };

  // clear interval when the app closes
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // listen to my chat list
  useEffect(() => {
    if (!userData) return;

    const chatRef = doc(db, "chats", userData.id);

    const unSub = onSnapshot(
      chatRef,
      async (res) => {
        try {
          if (res.exists()) {
            const chatItems = res.data().chatsData || [];
            const tempData = [];

            for (const item of chatItems) {
              const otherUserId = item.rId;
              if (!otherUserId) continue;

              const userSnap = await getDoc(doc(db, "users", otherUserId));

              if (userSnap.exists()) {
                tempData.push({
                  ...item,
                  userData: userSnap.data(),
                });
              }
            }

            setChatData(tempData.sort((a, b) => b.updatedAt - a.updatedAt));
          } else {
            setChatData([]);
          }
        } catch (error) {
          console.log("Chat loading error:", error);
        }
      },
      (error) => console.log("Chat listener error:", error)
    );

    return () => unSub();
  }, [userData]);

  // logout + clear all chat state
  const logoutUser = async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    await logout();
    setChatUser(null);
    setMessagesId(null);
    setMessages([]);
    setChatData([]);
    setUserData(null);
  };

  const value = {
    userData,
    setUserData,
    chatData,
    setChatData,
    loadUserData,
    messages,
    setMessages,
    messagesId,
    setMessagesId,
    chatUser,
    setChatUser,
    logoutUser,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
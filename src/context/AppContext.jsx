
import { createContext, useEffect, useState } from "react";
import { auth, db } from "../config/firebase";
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

    const loadUserData = async (uid) => {
        try {

            const userRef = doc(db, 'users', uid);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) {
                return;
            }

            const userData = userSnap.data();
            setUserData(userData);

            if (userData.avatar && userData.name) {
                navigate('/chat');
            } else {
                navigate('/profile');
            }

            await updateDoc(userRef, {
                lastSeen: Date.now()
            });

            setInterval(async () => {
                if (auth.currentUser) {
                    await updateDoc(userRef, {
                        lastSeen: Date.now()
                    });
                }
            }, 60000);

        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {

        if (!userData) return;

        const chatRef = doc(db, "chats", userData.id);

        const unSub = onSnapshot(chatRef, async (res) => {

            try {

                if (res.exists()) {

                    const chatItems = res.data().chatsData || [];
                    const tempData = [];

                    for (const item of chatItems) {

                        const otherUserId = item.rId;

                        if (!otherUserId) continue;

                        const userRef = doc(db, "users", otherUserId);
                        const userSnap = await getDoc(userRef);

                        if (userSnap.exists()) {

                            const otherUserData = userSnap.data();

                            tempData.push({
                                ...item,
                                userData: otherUserData
                            });

                        }
                    }

                    setChatData(
                        tempData.sort((a, b) => b.updatedAt - a.updatedAt)
                    );

                } else {
                    setChatData([]);
                }

            } catch (error) {
                console.log("Chat loading error:", error);
            }

        });

        return () => unSub();

    }, [userData]);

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
        setChatUser
    };

    return (
        <AppContext.Provider value={value}>
            {props.children}
        </AppContext.Provider>
    );

};

export default AppContextProvider;

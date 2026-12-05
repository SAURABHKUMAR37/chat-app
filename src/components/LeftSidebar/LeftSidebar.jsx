import React, { useContext, useState } from "react";
import "./LeftSidebar.css";
import assets from "../../assets/assets";
import Avatar from "../Avatar/Avatar";
import { useNavigate } from "react-router-dom";
import {
  collection,
  query,
  where,
  getDocs,
  setDoc,
  getDoc,
  serverTimestamp,
  updateDoc,
  arrayUnion,
  doc,
} from "firebase/firestore";
import { db } from "../../config/firebase";
import { AppContext } from "../../context/AppContext";

const LeftSidebar = () => {
  const navigate = useNavigate();
  const {
    userData,
    chatData,
    setChatUser,
    messagesId,
    setMessagesId,
    logoutUser,
  } = useContext(AppContext);

  const [user, setUser] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const inputHandler = async (e) => {
    try {
      setSearch(e.target.value);
      const input = e.target.value.trim();

      if (input) {
        setShowSearch(true);

        const q = query(
          collection(db, "users"),
          where("username", "==", input.toLowerCase())
        );
        const querySnap = await getDocs(q);

        if (!querySnap.empty && querySnap.docs[0].data().id !== userData.id) {
          const searchedUser = querySnap.docs[0].data();
          const userExist = (chatData || []).some(
            (chat) => chat.rId === searchedUser.id
          );
          setUser(userExist ? null : searchedUser);
        } else {
          setUser(null);
        }
      } else {
        setShowSearch(false);
        setUser(null);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const clearSearch = () => {
    setSearch("");
    setShowSearch(false);
    setUser(null);
  };

  const addChat = async () => {
    try {
      const myChatsRef = doc(db, "chats", userData.id);
      const myChatsSnap = await getDoc(myChatsRef);

      const existingChat = myChatsSnap.exists()
        ? (myChatsSnap.data().chatsData || []).find(
            (chat) => chat.rId === user.id
          )
        : null;

      if (existingChat) {
        setMessagesId(existingChat.messageID);
        setChatUser({ ...existingChat, userData: user });
        clearSearch();
        return;
      }

      const newMessageRef = doc(collection(db, "messages"));

      await setDoc(newMessageRef, {
        createAt: serverTimestamp(),
        messages: [],
      });

      await updateDoc(doc(db, "chats", user.id), {
        chatsData: arrayUnion({
          messageID: newMessageRef.id,
          lastMessage: "",
          rId: userData.id,
          updatedAt: Date.now(),
          messageSeen: true,
        }),
      });

      const myEntry = {
        messageID: newMessageRef.id,
        lastMessage: "",
        rId: user.id,
        updatedAt: Date.now(),
        messageSeen: true,
      };

      await updateDoc(myChatsRef, {
        chatsData: arrayUnion(myEntry),
      });

      // open the new chat right away
      setMessagesId(newMessageRef.id);
      setChatUser({ ...myEntry, userData: user });
      clearSearch();
    } catch (error) {
      console.log(error);
    }
  };

  const setChat = async (item) => {
    setMessagesId(item.messageID);
    setChatUser(item);

    // mark chat as seen
    try {
      const ref = doc(db, "chats", userData.id);
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const chatsData = snap.data().chatsData || [];
        const index = chatsData.findIndex((c) => c.messageID === item.messageID);

        if (index !== -1 && chatsData[index].messageSeen === false) {
          chatsData[index].messageSeen = true;
          await updateDoc(ref, { chatsData });
        }
      }
    } catch (error) {
      console.log(error);
    }
  };

  const formatListTime = (timestamp) => {
    if (!timestamp) return "";
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="ls">
      <div className="ls-top">
        <div className="ls-nav">
          <img src={assets.logo} className="logo" alt="" />

          <div className="menu">
            <img
              src={assets.menu_icon}
              alt="Menu"
              onClick={() => setMenuOpen(!menuOpen)}
            />
            {menuOpen && (
              <div className="sub-menu">
                <p
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/profile");
                  }}
                >
                  Edit profile
                </p>
                <hr />
                <p
                  onClick={() => {
                    setMenuOpen(false);
                    logoutUser();
                  }}
                >
                  Logout
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="ls-search">
          <img src={assets.search_icon} alt="" />
          <input
            onChange={inputHandler}
            value={search}
            type="text"
            placeholder="Search by username"
          />
        </div>
      </div>

      <div className="ls-list">
        {showSearch ? (
          user ? (
            <div onClick={addChat} className="friends add-user">
              <Avatar src={user.avatar} name={user.name} size={40} />
              <div className="friend-info">
                <p>{user.name || user.username}</p>
                <span>Tap to start chat</span>
              </div>
            </div>
          ) : (
            <p className="ls-empty">No new user found</p>
          )
        ) : (chatData || []).length === 0 ? (
          <p className="ls-empty">No chats yet. Search a username to start.</p>
        ) : (
          chatData.map((item) => {
            const isActive = item.messageID === messagesId;
            const isUnread = item.messageSeen === false && !isActive;

            return (
              <div
                onClick={() => setChat(item)}
                key={item.messageID}
                className={`friends ${isActive ? "active" : ""}`}
              >
                <Avatar
                  src={item.userData?.avatar}
                  name={item.userData?.name}
                  size={40}
                />
                <div className="friend-info">
                  <p className={isUnread ? "unread" : ""}>
                    {item.userData?.name}
                  </p>
                  <span>{item.lastMessage || "No messages yet"}</span>
                </div>
                <div className="friend-meta">
                  <small>{formatListTime(item.updatedAt)}</small>
                  {isUnread && <i className="unread-dot" />}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default LeftSidebar;
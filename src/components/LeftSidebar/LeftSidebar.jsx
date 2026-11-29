import React, { useContext, useState } from "react";
import "./LeftSidebar.css";
import assets from "../../assets/assets";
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
  const naviage = useNavigate();
  const { userData, chatData,chatUser,setChatUser,messagesId,setMessagesId } = useContext(AppContext);
  const [user, setUser] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const inputHandler = async (e) => {
    try {
      const input = e.target.value.trim();

      if (input) {
        setShowSearch(true);

        const userRef = collection(db, "users");

        const q = query(userRef, where("username", "==", input.toLowerCase()));

        const querySnap = await getDocs(q);

        if (!querySnap.empty && querySnap.docs[0].data().id !== userData.id) {
          const searchedUser = querySnap.docs[0].data();

         const userExist = (chatData || []).some(
  (chat) => chat.rId === searchedUser.id
);

          if (!userExist) {
            setUser(searchedUser);
          } else {
            setUser(null);
          }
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
  const addChat = async () => {
  try {
    const myChatsRef = doc(db, "chats", userData.id);
    const myChatsSnap = await getDoc(myChatsRef);

    const existingChat = myChatsSnap.exists()
      ? (myChatsSnap.data().chatsData || []).find(
          (chat) => chat.rId === user.id
        )
      : null;

    // If chat already exists, reuse its ID
    if (existingChat) {
      setMessagesId(existingChat.messageID);
      setChatUser({
        ...existingChat,
        userData: user,
      });

      setUser(null);
      setShowSearch(false);
      return;
    }

    // Otherwise create a new chat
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

    await updateDoc(myChatsRef, {
      chatsData: arrayUnion({
        messageID: newMessageRef.id,
        lastMessage: "",
        rId: user.id,
        updatedAt: Date.now(),
        messageSeen: true,
      }),
    });

    setUser(null);
    setShowSearch(false);

  } catch (error) {
    console.log(error);
  }
};

  const setChat=async(item)=>{
    setMessagesId(item.messageID)
    setChatUser(item)

  }

  return (
    <div className="ls">
      <div className="ls-top">
        <div className="ls-nav">
          <img src={assets.logo} className="logo" alt="" />
          <div className="menu">
            <img src={assets.menu_icon} alt="" />
            <div className="sub-menu">
              <p onClick={() => naviage("/profile")}>Edit Profile</p>
              <hr />
              <p>Logout</p>
            </div>
          </div>
        </div>

        <div className="ls-search">
          <img src={assets.search_icon} alt="" />
          <input
            onChange={inputHandler}
            type="text"
            placeholder="search here.."
          />
        </div>
      </div>
      <div className="ls-list">
        {showSearch && user ? (
          <div onClick={addChat} className="friends add-user">
            <img src={user.avatar} alt="" />
            <p>{user.name}</p>
          </div>
        ) : (
          (chatData || []).map((item, index) => (
            <div onClick={()=>setChat(item)} key={index} className="friends">
              <img src={item.userData?.avatar} alt="" />
              <div>
                <p>{item.userData?.name}</p> <span>{item.lastMessage}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default LeftSidebar;

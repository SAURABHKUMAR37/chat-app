
import React, { useContext, useEffect, useState } from 'react'
import './ChatBox.css'
import assets from '../../assets/assets'
import { AppContext } from '../../context/AppContext'

import {
    doc,
    onSnapshot,
    updateDoc,
    arrayUnion,
    getDoc
} from 'firebase/firestore'

import { db } from '../../config/firebase'
import { toast } from 'react-toastify'

// Change this path if your upload file is in another folder
import { uploadToCloudinary } from '../../config/cloudinary'
const ChatBox = () => {

    const {
        userData,
        messagesId,
        chatUser,
        messages,
        setMessages
    } = useContext(AppContext)

    const [input, setInput] = useState("")
    const [isUploading, setIsUploading] = useState(false)

    // Update chat preview for both users
    const updateChatPreview = async (lastMessage) => {

        const userIDs = [...new Set([chatUser.rId, userData.id])]

        await Promise.all(userIDs.map(async (id) => {

            const userChatsRef = doc(db, 'chats', id)
            const snapshot = await getDoc(userChatsRef)

            if (snapshot.exists()) {

                const chatsData = snapshot.data().chatsData || []

                const chatIndex = chatsData.findIndex(
                    (c) => c.messageID === messagesId
                )

                if (chatIndex !== -1) {

                    chatsData[chatIndex].lastMessage = lastMessage
                    chatsData[chatIndex].updatedAt = Date.now()

                    if (chatsData[chatIndex].rId === userData.id) {
                        chatsData[chatIndex].messageSeen = false
                    }

                    await updateDoc(userChatsRef, {
                        chatsData: chatsData
                    })
                }
            }
        }))
    }

    // Send text message
    const sendMessage = async () => {

        try {

            if (!input.trim()) return

            if (!messagesId || !userData || !chatUser) {
                toast.error("Please open a chat first")
                return
            }

            const messageText = input.trim()
            const messageRef = doc(db, "messages", messagesId)

            const messageSnap = await getDoc(messageRef)

            if (!messageSnap.exists()) {
                toast.error("Message document not found")
                return
            }

            await updateDoc(messageRef, {
                messages: arrayUnion({
                    sId: userData.id,
                    text: messageText,
                    createdAt: new Date()
                })
            })

            setInput("")

            await updateChatPreview(messageText.slice(0, 30))

        } catch (error) {

            console.error("Send message error:", error)
            toast.error(error.message)

        }
    }

    // Upload and send image
    const uploadImage = async (e) => {

        const file = e.target.files[0]

        if (!file) return

        try {

            if (!messagesId || !userData || !chatUser) {
                toast.error("Please open a chat first")
                return
            }

            if (!file.type.startsWith("image/")) {
                toast.error("Please select an image")
                return
            }

            if (file.size > 5 * 1024 * 1024) {
                toast.error("Image must be smaller than 5 MB")
                return
            }

            setIsUploading(true)

            // Upload image to Cloudinary
            const imageUrl = await uploadToCloudinary(file)

            // Save image URL in Firestore
            const messageRef = doc(db, "messages", messagesId)

            await updateDoc(messageRef, {
                messages: arrayUnion({
                    sId: userData.id,
                    text: "",
                    image: imageUrl,
                    type: "image",
                    createdAt: new Date()
                })
            })

            // Update chat preview
            await updateChatPreview("📷 Image")

            toast.success("Image sent successfully!")

        } catch (error) {

            console.error("Image upload error:", error)
            toast.error(error.message)

        } finally {

            setIsUploading(false)
            e.target.value = ""

        }
    }

    // Listen for messages
    useEffect(() => {

        if (!messagesId) {
            setMessages([])
            return
        }

        const unSub = onSnapshot(
            doc(db, 'messages', messagesId),
            (res) => {

                if (res.exists()) {

                    setMessages(
                        [...(res.data().messages || [])].reverse()
                    )

                } else {

                    setMessages([])

                }
            },
            (error) => {

                console.error("Message listener error:", error)
                toast.error(error.message)

            }
        )

        return () => unSub()

    }, [messagesId, setMessages])

    // Format message time
    const formatTime = (createdAt) => {

        if (!createdAt) return ""

        const date = createdAt?.toDate
            ? createdAt.toDate()
            : createdAt?.seconds
                ? new Date(createdAt.seconds * 1000)
                : new Date(createdAt)

        if (isNaN(date.getTime())) return ""

        return date.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    return chatUser ? (

        <div className='chat-box'>

            {/* Chat header */}
            <div className="chat-user">

                <img src={chatUser.userData?.avatar} alt='' />

                <p>
                    {chatUser.userData?.name}
                    <img
                        className='dot'
                        src={assets.green_dot}
                        alt=''
                    />
                </p>

                <img
                    src={assets.help_icon}
                    className='help'
                    alt=''
                />

            </div>

            {/* Messages */}
            <div className="chat-msg">

                {messages && messages.map((msg, index) => (

                    <div
                        key={index}
                        className={
                            msg.sId === userData.id ? 's-msg' : 'r-msg'
                        }
                    >

                        {/* Show image or text */}
                        {msg.image ? (

                            <img
                                src={msg.image}
                                className="chat-image"
                                alt="Shared image"
                            />

                        ) : (

                            <p className='msg'>{msg.text}</p>

                        )}

                        <div>

                            <img
                                src={
                                    msg.sId === userData.id
                                        ? userData.avatar
                                        : chatUser.userData?.avatar
                                }
                                alt=''
                            />

                            <p>{formatTime(msg.createdAt)}</p>

                        </div>

                    </div>

                ))}

            </div>

            {/* Chat input */}
            <div className="chat-input">

                <input
                    onChange={(e) => setInput(e.target.value)}
                    value={input}
                    type='text'
                    placeholder='Send a message'
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            sendMessage()
                        }
                    }}
                />

                {/* Image selection */}
                <input
                    type='file'
                    id='image'
                    accept='image/png,image/jpeg,image/webp'
                    hidden
                    onChange={uploadImage}
                    disabled={isUploading}
                />

                <label htmlFor='image'>
                    <img
                        src={assets.gallery_icon}
                        alt='Upload image'
                        style={{
                            cursor: isUploading ? 'not-allowed' : 'pointer',
                            opacity: isUploading ? 0.5 : 1
                        }}
                    />
                </label>

                {/* Send button */}
                <img
                    onClick={sendMessage}
                    src={assets.send_button}
                    alt='Send'
                    style={{ cursor: 'pointer' }}
                />

            </div>

            {isUploading && (
                <p className="upload-status">
                    Uploading image...
                </p>
            )}

        </div>

    ) : (

        <div className='chat-welcome'>

            <img src={assets.logo_icon} alt='' />

            <p>Chat anytime, anywhere</p>

        </div>

    )

}

export default ChatBox

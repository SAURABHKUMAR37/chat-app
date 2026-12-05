import React, { useContext, useEffect, useState } from 'react'
import './ChatBox.css'
import assets from '../../assets/assets'
import Avatar from '../Avatar/Avatar'
import usePeer from '../../hooks/UsePeer'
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
import { uploadToCloudinary } from '../../config/cloudinary'

// convert Firestore timestamp / Date / number into a Date
const toDate = (createdAt) => {
    if (!createdAt) return null

    const date = createdAt?.toDate
        ? createdAt.toDate()
        : createdAt?.seconds
            ? new Date(createdAt.seconds * 1000)
            : new Date(createdAt)

    return isNaN(date.getTime()) ? null : date
}

const formatTime = (createdAt) => {
    const date = toDate(createdAt)
    if (!date) return ''

    return date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    })
}

const dayLabel = (date) => {
    const today = new Date()
    const yesterday = new Date()
    yesterday.setDate(today.getDate() - 1)

    if (date.toDateString() === today.toDateString()) return 'Today'
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'

    return date.toLocaleDateString([], {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    })
}

const ChatBox = () => {

    const {
        userData,
        messagesId,
        chatUser,
        setChatUser,
        setMessagesId,
        messages,
        setMessages
    } = useContext(AppContext)

    const [input, setInput] = useState('')
    const [isUploading, setIsUploading] = useState(false)

    const { peer, isOnline } = usePeer(chatUser?.rId)
    const peerData = peer || chatUser?.userData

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
                toast.error('Please open a chat first')
                return
            }

            const messageText = input.trim()
            const messageRef = doc(db, 'messages', messagesId)

            const messageSnap = await getDoc(messageRef)

            if (!messageSnap.exists()) {
                toast.error('Message document not found')
                return
            }

            setInput('')

            await updateDoc(messageRef, {
                messages: arrayUnion({
                    sId: userData.id,
                    text: messageText,
                    createdAt: new Date()
                })
            })

            await updateChatPreview(messageText.slice(0, 30))

        } catch (error) {

            console.error('Send message error:', error)
            toast.error(error.message)

        }
    }

    // Upload and send image
    const uploadImage = async (e) => {

        const file = e.target.files[0]

        if (!file) return

        try {

            if (!messagesId || !userData || !chatUser) {
                toast.error('Please open a chat first')
                return
            }

            if (!file.type.startsWith('image/')) {
                toast.error('Please select an image')
                return
            }

            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image must be smaller than 5 MB')
                return
            }

            setIsUploading(true)

            const imageUrl = await uploadToCloudinary(file)

            const messageRef = doc(db, 'messages', messagesId)

            await updateDoc(messageRef, {
                messages: arrayUnion({
                    sId: userData.id,
                    text: '',
                    image: imageUrl,
                    type: 'image',
                    createdAt: new Date()
                })
            })

            await updateChatPreview('📷 Image')

        } catch (error) {

            console.error('Image upload error:', error)
            toast.error(error.message)

        } finally {

            setIsUploading(false)
            e.target.value = ''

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
                    setMessages([...(res.data().messages || [])].reverse())
                } else {
                    setMessages([])
                }
            },
            (error) => {
                console.error('Message listener error:', error)
                toast.error(error.message)
            }
        )

        return () => unSub()

    }, [messagesId, setMessages])

    const goBack = () => {
        setChatUser(null)
        setMessagesId(null)
    }

    return chatUser ? (

        <div className='chat-box'>

            {/* Chat header */}
            <div className='chat-user'>

                <img
                    src={assets.arrow_icon}
                    className='back-btn'
                    alt='Back'
                    onClick={goBack}
                />

                <Avatar
                    src={peerData?.avatar}
                    name={peerData?.name}
                    size={40}
                    online={isOnline}
                />

                <div className='peer'>
                    <h4>{peerData?.name}</h4>
                    <span className={isOnline ? 'online' : ''}>
                        {isOnline ? 'Online' : 'Offline'}
                    </span>
                </div>

                <img src={assets.help_icon} className='help' alt='' />

            </div>

            {/* Messages (list is newest-first, CSS column-reverse puts newest at bottom) */}
            <div className='chat-msg'>

                {messages && messages.map((msg, index) => {

                    const mine = msg.sId === userData.id
                    const date = toDate(msg.createdAt)
                    const older = messages[index + 1]
                    const olderDate = older ? toDate(older.createdAt) : null

                    const showDate =
                        date &&
                        (!olderDate ||
                            olderDate.toDateString() !== date.toDateString())

                    return (
                        <React.Fragment key={messages.length - index}>

                            <div className={`msg-row ${mine ? 'mine' : 'theirs'}`}>

                                {!mine && (
                                    <Avatar
                                        src={peerData?.avatar}
                                        name={peerData?.name}
                                        size={26}
                                    />
                                )}

                                <div className='msg-col'>

                                    {msg.image ? (
                                        <a
                                            href={msg.image}
                                            target='_blank'
                                            rel='noreferrer'
                                        >
                                            <img
                                                src={msg.image}
                                                className='chat-image'
                                                alt='Shared'
                                            />
                                        </a>
                                    ) : (
                                        <p className='msg'>{msg.text}</p>
                                    )}

                                    <span className='msg-time'>
                                        {formatTime(msg.createdAt)}
                                    </span>

                                </div>

                            </div>

                            {showDate && (
                                <div className='date-sep'>
                                    <span>{dayLabel(date)}</span>
                                </div>
                            )}

                        </React.Fragment>
                    )
                })}

            </div>

            {isUploading && (
                <p className='upload-status'>Uploading image...</p>
            )}

            {/* Input */}
            <div className='chat-input'>

                <input
                    className='text-input'
                    onChange={(e) => setInput(e.target.value)}
                    value={input}
                    type='text'
                    placeholder='Type a message'
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            sendMessage()
                        }
                    }}
                />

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

                <img
                    className='send-btn'
                    onClick={sendMessage}
                    src={assets.send_button}
                    alt='Send'
                />

            </div>

        </div>

    ) : (

        <div className='chat-welcome'>

            <img src={assets.logo_icon} alt='' />

            <p>Chat anytime, anywhere</p>

        </div>

    )
}

export default ChatBox
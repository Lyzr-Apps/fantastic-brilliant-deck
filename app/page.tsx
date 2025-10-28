'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { RotateCcw, Send } from 'lucide-react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  error?: boolean
  retryable?: boolean
}

interface AgentResponse {
  response: string
  confidence?: number
  context_used?: boolean
  message_count?: number
  metadata?: {
    processing_time?: string
    conversation_context?: string
  }
}

const AGENT_ID = '6900c972fe3c45b82238bf96'
const SUGGESTED_QUESTIONS = [
  'What can you help me with?',
  'Tell me something interesting',
  'How do I ask you questions?'
]

export default function ChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [isFirstLoad, setIsFirstLoad] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Initialize with welcome message
  useEffect(() => {
    if (isFirstLoad) {
      const welcomeMsg: Message = {
        id: 'welcome',
        role: 'assistant',
        content: 'Hello! I\'m your AI assistant. How can I help you today?',
        timestamp: new Date(),
      }
      setMessages([welcomeMsg])
      setIsFirstLoad(false)
    }
  }, [isFirstLoad])

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Adjust textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      const newHeight = Math.min(textareaRef.current.scrollHeight, 96) // max 4 lines (~96px)
      textareaRef.current.style.height = `${newHeight}px`
    }
  }, [input])

  const sendMessage = async (messageText?: string) => {
    const textToSend = messageText || input.trim()
    if (!textToSend || loading) return

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMessage])
    setInput('')

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    setLoading(true)

    // Add typing indicator
    const typingId = 'typing-' + Date.now()
    setMessages(prev => [...prev, {
      id: typingId,
      role: 'assistant',
      content: 'typing',
      timestamp: new Date(),
    }])

    try {
      // Get last 10 messages for context (excluding typing indicator)
      const contextMessages = messages
        .filter(m => m.id !== typingId && !m.id.startsWith('typing-'))
        .slice(-9) // Last 9 to make room for current user message

      // Prepare conversation history
      const conversationHistory = [
        ...contextMessages,
        userMessage
      ].map(m => ({
        role: m.role,
        content: m.content
      }))

      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          agent_id: AGENT_ID,
          conversation_history: conversationHistory
        })
      })

      const data = await response.json()

      // Remove typing indicator
      setMessages(prev => prev.filter(m => m.id !== typingId))

      if (data.success && data.response) {
        // Extract response text - handle various response formats
        const responseText = typeof data.response === 'string'
          ? data.response
          : (data.response.response || data.response.message || JSON.stringify(data.response))

        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: responseText,
          timestamp: new Date(),
        }
        setMessages(prev => [...prev, aiMessage])
      } else {
        // Error message
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
          error: true,
          retryable: true,
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      // Remove typing indicator
      setMessages(prev => prev.filter(m => m.id !== typingId))

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Connection error. Please try again.',
        timestamp: new Date(),
        error: true,
        retryable: true,
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const handleNewChat = () => {
    const welcomeMsg: Message = {
      id: 'welcome-' + Date.now(),
      role: 'assistant',
      content: 'Hello! I\'m your AI assistant. How can I help you today?',
      timestamp: new Date(),
    }
    setMessages([welcomeMsg])
    setInput('')
    setLoading(false)
  }

  const isWelcomeState = messages.length === 1 && messages[0].role === 'assistant'

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-gray-900">Chat Assistant</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNewChat}
            className="flex items-center gap-2 text-gray-700 border-gray-300 hover:bg-gray-50"
          >
            <RotateCcw size={16} />
            New Chat
          </Button>
        </div>
      </header>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto pt-20 pb-32 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Welcome State with Suggestions */}
          {isWelcomeState && (
            <div className="mt-12 space-y-6">
              <div className="text-center">
                <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome</h2>
                <p className="text-gray-600">Ask me anything. I'm here to help.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SUGGESTED_QUESTIONS.map((question, idx) => (
                  <Card
                    key={idx}
                    className="p-4 cursor-pointer border border-gray-300 hover:border-blue-500 hover:bg-blue-50 transition-colors"
                    onClick={() => sendMessage(question)}
                  >
                    <p className="text-gray-700 text-center text-sm">{question}</p>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="space-y-4 mt-6">
            {messages.map((message) => {
              const isUser = message.role === 'user'
              const isTyping = message.content === 'typing'

              return (
                <div
                  key={message.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-md lg:max-w-2xl px-4 py-3 rounded-lg ${
                      isUser
                        ? 'bg-gray-200 text-gray-900'
                        : message.error
                        ? 'bg-red-100 text-red-900'
                        : 'bg-blue-100 text-gray-900'
                    }`}
                  >
                    {isTyping ? (
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                    )}

                    {message.retryable && (
                      <button
                        onClick={() => {
                          const lastUserMsg = messages
                            .filter(m => m.role === 'user')
                            .pop()
                          if (lastUserMsg) {
                            sendMessage(lastUserMsg.content)
                          }
                        }}
                        className="mt-2 text-xs text-blue-600 hover:text-blue-800 underline"
                      >
                        Retry
                      </button>
                    )}

                    <div className="text-xs text-gray-500 mt-1">
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex gap-3 items-end">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message... (Shift+Enter for new line)"
              className="flex-1 resize-none max-h-24 border-gray-300 text-gray-900 placeholder-gray-500"
              disabled={loading}
              rows={1}
            />
            <Button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
            >
              <Send size={18} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

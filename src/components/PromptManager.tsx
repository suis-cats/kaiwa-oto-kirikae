"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, Check, X, ChevronDown, ChevronUp } from "lucide-react";

export interface PromptData {
  id: string;
  name: string;
  content: string;
}

interface PromptManagerProps {
  onPromptSelect: (prompt: PromptData) => void;
}

const DEFAULT_PROMPT: PromptData = {
  id: "default",
  name: "Default Keywords (Top 5)",
  content: `【指示】
あなたは会話の内容を分析するAIアシスタントです。
ユーザーから提供された会話テキストを読み、重要なキーワードを重要度順に上位5つ抽出してください。

回答は必ず以下のJSON形式のみで行ってください。それ以外の文章は含めないでください。
{
  "keywords": ["キーワード1", "キーワード2", "キーワード3", "キーワード4", "キーワード5"]
}

【会話テキスト】
{{text}}`
};

export function PromptManager({ onPromptSelect }: PromptManagerProps) {
  const [prompts, setPrompts] = useState<PromptData[]>([DEFAULT_PROMPT]);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PROMPT.id);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  
  // Editor State
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editContent, setEditContent] = useState("");

  // Load from LocalStorage
  useEffect(() => {
    const saved = localStorage.getItem("transcription-app-prompts");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
           setPrompts(parsed);
           
           // Restore selected if possible
           const activeId = localStorage.getItem("transcription-app-active-prompt-id");
           if (activeId && parsed.find(p => p.id === activeId)) {
             setSelectedId(activeId);
             onPromptSelect(parsed.find(p => p.id === activeId)!);
           } else {
             onPromptSelect(parsed[0]);
           }
        }
      } catch (e) {
        console.error("Failed to load prompts", e);
      }
    } else {
        // First load
        onPromptSelect(DEFAULT_PROMPT);
    }
    setIsInitialized(true);
  }, [onPromptSelect]);

  // Save to LocalStorage
  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem("transcription-app-prompts", JSON.stringify(prompts));
  }, [prompts, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem("transcription-app-active-prompt-id", selectedId);
  }, [selectedId, isInitialized]);

  const handleSelect = (prompt: PromptData) => {
    setSelectedId(prompt.id);
    onPromptSelect(prompt);
  };

  const handleAddNew = () => {
    setIsEditing(true);
    setEditId(null); // New
    setEditName("New Prompt");
    setEditContent(DEFAULT_PROMPT.content);
  };

  const handleEdit = (prompt: PromptData, e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditing(true);
    setEditId(prompt.id);
    setEditName(prompt.name);
    setEditContent(prompt.content);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this prompt?")) return;
    
    const newPrompts = prompts.filter(p => p.id !== id);
    setPrompts(newPrompts);

    if (selectedId === id) {
        // Fallback to first available
        const fallback = newPrompts[0] || DEFAULT_PROMPT;
        setSelectedId(fallback.id);
        onPromptSelect(fallback);
    }
  };

  const handleSave = () => {
    if (!editName.trim() || !editContent.trim()) {
        alert("Name and Content are required.");
        return;
    }

    if (editId) {
        // Update existing
        setPrompts(prev => prev.map(p => 
            p.id === editId ? { ...p, name: editName, content: editContent } : p
        ));
    } else {
        // Create new
        const newPrompt = {
            id: crypto.randomUUID(),
            name: editName,
            content: editContent
        };
        setPrompts(prev => [...prev, newPrompt]);
        handleSelect(newPrompt);
    }
    setIsEditing(false);
  };

  return (
    <div className="bg-white border border-gray-300 rounded-md shadow-sm overflow-hidden flex flex-col">
      <div 
        className="p-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center cursor-pointer hover:bg-gray-100 transition"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-700 text-sm">Prompt Strategy</span>
            <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full border border-blue-200">
                {prompts.find(p => p.id === selectedId)?.name || "Select Prompt"}
            </span>
        </div>
        {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </div>

      {isExpanded && !isEditing && (
        <div className="p-2 space-y-1 max-h-[300px] overflow-y-auto bg-gray-50/50">
            {prompts.map(prompt => (
                <div 
                    key={prompt.id}
                    onClick={() => handleSelect(prompt)}
                    className={`
                        flex justify-between items-center p-2 rounded cursor-pointer border
                        ${selectedId === prompt.id 
                            ? "bg-blue-50 border-blue-200 ring-1 ring-blue-100" 
                            : "bg-white border-gray-200 hover:border-blue-200"
                        }
                    `}
                >
                    <span className={`text-sm ${selectedId === prompt.id ? "font-medium text-blue-800" : "text-gray-700"}`}>
                        {prompt.name}
                    </span>
                    
                    <div className="flex gap-1">
                        <button 
                            onClick={(e) => handleEdit(prompt, e)}
                            className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600"
                            title="Edit"
                        >
                            <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {/* Prevent deleting the last prompt or strict default if we want to enforce one */}
                        {prompts.length > 1 && (
                            <button 
                                onClick={(e) => handleDelete(prompt.id, e)}
                                className="p-1 hover:bg-red-50 rounded text-gray-400 hover:text-red-500"
                                title="Delete"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            ))}
            
            <button 
                onClick={handleAddNew}
                className="w-full flex items-center justify-center gap-1 p-2 mt-2 text-sm text-blue-600 hover:bg-blue-50 border border-dashed border-blue-200 rounded transition"
            >
                <Plus className="w-4 h-4" /> New Strategy
            </button>
        </div>
      )}

      {isEditing && (
        <div className="p-4 bg-white animate-in slide-in-from-top-2">
            <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 mb-1">Name</label>
                <input 
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full p-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="e.g. Detailed Analysis"
                />
            </div>
            
            <div className="mb-4">
                <div className="flex justify-between mb-1">
                    <label className="block text-xs font-medium text-gray-500">System Prompt</label>
                    <span className="text-[10px] text-gray-400">Use {"{{text}}"} placeholder for conversation content</span>
                </div>
                <textarea 
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full h-48 p-2 text-sm font-mono border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none leading-relaxed"
                    placeholder="Enter system prompt..."
                />
            </div>

            <div className="flex justify-end gap-2">
                <button 
                    onClick={() => setIsEditing(false)}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded border border-gray-200"
                >
                    <X className="w-3.5 h-3.5" /> Cancel
                </button>
                <button 
                    onClick={handleSave}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded shadow-sm"
                >
                    <Check className="w-3.5 h-3.5" /> Save Strategy
                </button>
            </div>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  MessageSquarePlus,
  Pencil,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { ActiveView, Conversation, UILanguage } from "../types";
import { groupConversationsByDate } from "../utils/storage";
import { AssistantEmblem } from "./AssistantEmblem";

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: ActiveView;
  uiLanguage: UILanguage;
  userName: string;
  userBio: string;
  t: Translations;
  mobileOpen: boolean;
  desktopOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onOpenSettings: () => void;
  onChangeLanguage: (lang: UILanguage) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "D";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({
  conversations,
  activeConversationId,
  activeView,
  uiLanguage,
  userName,
  userBio,
  t,
  mobileOpen,
  desktopOpen,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  onOpenSettings,
  onChangeLanguage,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  const groups = useMemo(() => groupConversationsByDate(filtered), [filtered]);

  const groupLabels = {
    today: t.today,
    yesterday: t.yesterday,
    previous7Days: t.previous7Days,
    older: t.older,
  };

  const commitRename = () => {
    if (editingId && editingValue.trim()) {
      onRenameConversation(editingId, editingValue.trim());
    }
    setEditingId(null);
    setEditingValue("");
  };

  const displayUser = userName.trim() || "Dawit";

  const sidebarBody = (
    <div className="flex flex-col h-full w-full bg-[#070D1F]/92 backdrop-blur-2xl text-slate-200 border-r border-blue-200/[0.11] shadow-[4px_0_32px_rgba(2,6,20,0.45)]">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 shrink-0 border-b border-blue-200/[0.08]">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-3 min-w-0 text-left group"
        >
          <AssistantEmblem size="sm" />
          <span className="font-display font-bold text-[17px] tracking-tight bg-gradient-to-r from-white via-blue-100 to-violet-200 bg-clip-text text-transparent truncate">
            {t.appName}
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action: New Chat */}
      <div className="px-3.5 pt-3.5 pb-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="btn-dawit-glow w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-white text-sm font-medium flex items-center justify-center gap-2"
        >
          <MessageSquarePlus className="w-4 h-4 shrink-0" />
          <span className="truncate">{t.newChat}</span>
        </button>
      </div>

      {/* Search History */}
      <div className="px-3.5 pb-2.5 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-blue-300/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchHistory}
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#040712]/70 border border-blue-200/[0.11] text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-400/55 transition-colors"
          />
        </div>
      </div>

      {/* Section Header */}
      <div className="px-4 pt-1 pb-1.5 text-[11px] font-medium text-blue-200/50 shrink-0">
        {t.chatHistory}
      </div>

      {/* Scrollable Chat History */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500">
            {searchQuery.trim() ? t.noMatchingConversations : t.noConversations}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">
                {groupLabels[group.key]}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive =
                    activeView === "chat" && conv.id === activeConversationId;
                  const isEditing = editingId === conv.id;

                  return (
                    <li key={conv.id} className="group relative">
                      {isEditing ? (
                        <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#101F3F] border border-blue-400/50">
                          <input
                            type="text"
                            autoFocus
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitRename();
                              if (e.key === "Escape") {
                                setEditingId(null);
                                setEditingValue("");
                              }
                            }}
                            onBlur={commitRename}
                            className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              commitRename();
                            }}
                            className="p-1 text-blue-300 hover:text-white"
                            aria-label={t.save}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`flex items-center rounded-xl transition-colors border ${
                            isActive
                              ? "bg-gradient-to-r from-blue-600/22 to-violet-600/18 border-blue-400/30 text-white"
                              : "border-transparent text-slate-300 hover:bg-white/[0.045] hover:text-slate-100"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }}
                            className="flex-1 min-w-0 text-left px-3 py-2.5 min-h-[42px] text-[13.5px] leading-snug truncate"
                            title={conv.title}
                          >
                            {conv.title}
                          </button>
                          <div
                            className={`flex items-center pr-1.5 gap-0.5 shrink-0 ${
                              isActive
                                ? "opacity-100"
                                : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100"
                            } transition-opacity`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(conv.id);
                                setEditingValue(conv.title);
                              }}
                              aria-label={t.renameChat}
                              title={t.renameChat}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-100 hover:bg-white/[0.08] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(conv.id);
                              }}
                              aria-label={t.deleteChat}
                              title={t.deleteChat}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/12 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>

      {/* Footer: Language + Settings + User Profile */}
      <div className="p-3 border-t border-blue-200/[0.09] space-y-2.5 shrink-0 pb-safe bg-[#050918]/70">
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#040712]/80 border border-blue-200/[0.1]"
          role="group"
          aria-label={t.interfaceLanguage}
        >
          <button
            type="button"
            onClick={() => onChangeLanguage("en")}
            className={`py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              uiLanguage === "en"
                ? "bg-gradient-to-r from-blue-600/35 to-violet-600/30 text-white border border-blue-400/30"
                : "text-slate-400 hover:text-slate-200 border border-transparent"
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLanguage("am")}
            className={`py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              uiLanguage === "am"
                ? "bg-gradient-to-r from-blue-600/35 to-violet-600/30 text-white border border-blue-400/30"
                : "text-slate-400 hover:text-slate-200 border border-transparent"
            }`}
          >
            አማርኛ
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors border ${
            activeView === "settings"
              ? "bg-gradient-to-r from-blue-600/20 to-violet-600/20 text-blue-100 border-blue-400/35"
              : "text-slate-300 hover:text-white hover:bg-white/[0.05] border-transparent"
          }`}
        >
          <Settings className="w-4 h-4 shrink-0 text-blue-300/90" />
          <span className="truncate">{t.settings}</span>
        </button>

        {/* User Profile Card */}
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="w-full p-2.5 rounded-2xl glass-card hover:border-blue-400/35 flex items-center gap-3 text-left transition-colors group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-xs font-semibold text-white shrink-0 shadow-[0_0_16px_rgba(99,102,241,0.35)]">
            {getInitials(displayUser)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-100 truncate">
              {displayUser}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {userBio.trim() || t.localWorkspace}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-300 transition-colors shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-full overflow-hidden transition-[width] duration-200 ease-out ${
          desktopOpen ? "w-[280px]" : "w-0"
        }`}
      >
        <div className="w-[280px] h-full">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#02050D]/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[85vw] max-w-[308px] h-full shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}

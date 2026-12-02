# Virtual Ofis

Claude Code agentlərinin (rəhbər Claude + rol agentləri) 3D ofisi. Three.js + kiçik Python server.

## İşə salmaq

İş masasındakı **`3D Ofis.bat`** — iki kliklə açılır. Server kiçildilmiş pəncərədə işləyir,
brauzer `http://127.0.0.1:8765/` ünvanında açılır. Ofis artıq açıqdırsa, yalnız brauzer açılır.

Əl ilə: `start-office.bat` və ya `python server.py` (ilk dəfə `npm install`).

## Necə işləyir

```
Claude Code hook-ları ──► hooks/office_events.py ──► ~/.claude/office/events.jsonl
                                                            │
                          brauzer (web/main.js) ◄── server.py /api/events (1 san polling)
```

- Hook `~/.claude/settings.json`-da qoşulub (istifadəçi səviyyəsi) — bütün layihələri görür:
  `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreToolUse`.
- **Məxfilik:** prompt mətni, Bash/PowerShell əmrləri, fayl məzmunu yazılmır — yalnız alət adı və faylın
  qısa adı. Fayl 5 MB-dan sonra `.1`-ə rotasiya olunur. Server yalnız `127.0.0.1`-ə bağlanır.
- Masalar `office.config.json`-dakı layihələrin `.claude/agents/*.md` fayllarından qurulur
  (+ `~/.claude/agents/`). Agentlər departament otaqlarına bölünür (`web/js/layout.js` → `DEPTS`):
  Keyfiyyət və Təhlükəsizlik · Rəhbərlik · Analitika və Data. Siyahıda olmayan yeni rol agenti
  ən boş otağa (maks. 3 masa) düşür. Yeni agent əlavə edəndə səhifəni yenilə.
- Daxili agentlər (Explore, Plan, general-purpose …) qapıdan girib **ümumi masada** noutbukla oturur,
  6 dəqiqə boş qaldıqdan sonra çıxıb gedirlər. Boş masa saxlanmır.

## Səhnə

- Boş vaxt: masada oturur, ətrafa baxır, arabir qəhvəyə, kamin qarşısındakı kreslolara, yolkaya,
  pəncərəyə və oyun guşəsinə (divanda pultla yarış) gedir.
- İş: monitor agentin rəngində yanır, yazır, başı üstündə alət + fayl görünür.
- Claude agent çağıranda masadan agentin masasına tapşırıq zərfi uçur.
- Ofis həmişə gecə rejimindədir (qarlı şəhər, lampalar, kamin, yolka, girlandlar); divar saatı real vaxtı göstərir.
- Ofis pişiyi Pələng kamin qarşısında, pufda, server şkafının yanında yatır; klikləyəndə sığallanır.
- Test parametrləri: `?demo=1` (saxta iş), `?wander=1` (agentlər dərhal gəzintiyə çıxır),
  `?cam=home|close|cozy|game`.
- Personaja klik — kart (təsvir, bu günkü çağırış sayı və vaxt).

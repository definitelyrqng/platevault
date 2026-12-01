--[[
	Client  (LocalScript)  ->  StarterPlayer.StarterPlayerScripts.Client

	Builds the whole UI from code and all the juice:
	  HUD (coins/gems/backpack/rebirths + boost timer), side menu,
	  Shop, Pets (eggs + inventory), Zones, Rebirth, Gems (prestige),
	  Store, Codes, Daily. Plus: toast popups, egg-hatch reveal, and
	  equipped pets orbiting your character.
]]

local Players           = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService        = game:GetService("RunService")
local TweenService      = game:GetService("TweenService")

local player  = Players.LocalPlayer
local GameConfig = require(ReplicatedStorage:WaitForChild("GameConfig"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local R = {}
for _, name in ipairs({"UpdateUI","Sell","BuyUpgrade","UnlockZone","Teleport","Rebirth",
	"BuyPass","BuyProduct","HatchEgg","HatchResult","EquipPet","BuyGemShop",
	"RedeemCode","ClaimDaily","Toast"}) do
	R[name] = Remotes:WaitForChild(name)
end

local state = nil

-------------------------------------------------------------------------------
-- FORMATTING
-------------------------------------------------------------------------------
local SUFFIX = {"","K","M","B","T","Qa","Qi","Sx","Sp","Oc","No","Dc"}
local function fmt(n)
	n = math.floor((n or 0) + 0.5)
	if n < 1000 then return tostring(n) end
	local i, v = 1, n
	while v >= 1000 and i < #SUFFIX do v = v/1000; i = i+1 end
	return string.format("%.1f%s", v, SUFFIX[i])
end
local function fmtTime(sec)
	sec = math.max(0, math.floor(sec))
	local m = math.floor(sec/60); local s = sec%60
	return string.format("%d:%02d", m, s)
end

-------------------------------------------------------------------------------
-- COLORS + UI HELPERS
-------------------------------------------------------------------------------
local C = {
	Panel=Color3.fromRGB(28,32,44), Panel2=Color3.fromRGB(40,46,62),
	Accent=Color3.fromRGB(90,150,255), Green=Color3.fromRGB(70,200,110),
	Gold=Color3.fromRGB(255,200,70), Red=Color3.fromRGB(230,90,90),
	Gem=Color3.fromRGB(120,230,255), Text=Color3.fromRGB(240,244,255),
	Sub=Color3.fromRGB(165,175,195),
}
local function rarityColor(r) local d = GameConfig.Rarities[r]; return d and d.Color or C.Text end
local function corner(o,r) local c=Instance.new("UICorner"); c.CornerRadius=UDim.new(0,r or 10); c.Parent=o; return c end
local function pad(o,p) local u=Instance.new("UIPadding"); for _,s in ipairs({"PaddingLeft","PaddingRight","PaddingTop","PaddingBottom"}) do u[s]=UDim.new(0,p) end; u.Parent=o; return u end
local function make(cl,props,parent) local o=Instance.new(cl); for k,v in pairs(props) do o[k]=v end; if parent then o.Parent=parent end; return o end
local function clearRows(frame) for _,c in ipairs(frame:GetChildren()) do if not c:IsA("UILayout") and not c:IsA("UIPadding") then c:Destroy() end end end

local gui = make("ScreenGui", {Name="OrbSimUI", ResetOnSpawn=false, IgnoreGuiInset=true,
	ZIndexBehavior=Enum.ZIndexBehavior.Sibling}, player:WaitForChild("PlayerGui"))

-------------------------------------------------------------------------------
-- TOP HUD
-------------------------------------------------------------------------------
local hud = make("Frame", {Size=UDim2.new(0,660,0,64), Position=UDim2.new(0.5,0,0,14),
	AnchorPoint=Vector2.new(0.5,0), BackgroundColor3=C.Panel, BackgroundTransparency=0.05}, gui)
corner(hud,14)
make("UIListLayout",{FillDirection=Enum.FillDirection.Horizontal,
	HorizontalAlignment=Enum.HorizontalAlignment.Center, VerticalAlignment=Enum.VerticalAlignment.Center,
	Padding=UDim.new(0,8)}, hud)

local function chip(icon,color)
	local f=make("Frame",{Size=UDim2.new(0,155,0,44), BackgroundColor3=C.Panel2}, hud); corner(f,10)
	make("TextLabel",{Size=UDim2.new(0,38,1,0), BackgroundTransparency=1, Text=icon, TextScaled=true,
		Font=Enum.Font.GothamBold, TextColor3=color}, f)
	return make("TextLabel",{Size=UDim2.new(1,-42,1,0), Position=UDim2.new(0,42,0,0), BackgroundTransparency=1,
		Text="0", TextXAlignment=Enum.TextXAlignment.Left, TextScaled=true, Font=Enum.Font.GothamBlack,
		TextColor3=C.Text}, f)
end
local coinsLabel = chip("💰",C.Gold)
local gemsLabel  = chip("💎",C.Gem)
local backLabel  = chip("🎒",C.Accent)
local rebLabel   = chip("🔁",C.Green)

-- boost banner (under HUD)
local boostBanner = make("TextLabel",{Size=UDim2.new(0,300,0,26), Position=UDim2.new(0.5,0,0,84),
	AnchorPoint=Vector2.new(0.5,0), BackgroundColor3=C.Gold, Text="", TextScaled=true, Visible=false,
	Font=Enum.Font.GothamBold, TextColor3=Color3.fromRGB(40,30,0)}, gui)
corner(boostBanner,8)

-------------------------------------------------------------------------------
-- SELL BUTTON
-------------------------------------------------------------------------------
local sellBtn = make("TextButton",{Size=UDim2.new(0,260,0,60), Position=UDim2.new(0.5,0,1,-24),
	AnchorPoint=Vector2.new(0.5,1), BackgroundColor3=C.Green, Text="💰  SELL ALL", TextScaled=true,
	Font=Enum.Font.GothamBlack, TextColor3=Color3.new(1,1,1)}, gui)
corner(sellBtn,14); pad(sellBtn,10)
sellBtn.MouseButton1Click:Connect(function() R.Sell:FireServer() end)

-------------------------------------------------------------------------------
-- SIDE MENU
-------------------------------------------------------------------------------
local menu = make("Frame",{Size=UDim2.new(0,120,0,440), Position=UDim2.new(0,16,0.5,0),
	AnchorPoint=Vector2.new(0,0.5), BackgroundTransparency=1}, gui)
make("UIListLayout",{Padding=UDim.new(0,8), HorizontalAlignment=Enum.HorizontalAlignment.Center}, menu)

local panels = {}
local function hideAll() for _,p in pairs(panels) do p.Visible=false end end
local function menuButton(text,color,panelName)
	local b=make("TextButton",{Size=UDim2.new(0,120,0,46), BackgroundColor3=color, Text=text, TextScaled=true,
		Font=Enum.Font.GothamBold, TextColor3=Color3.new(1,1,1)}, menu); corner(b,12); pad(b,7)
	b.MouseButton1Click:Connect(function()
		local p=panels[panelName]; if not p then return end
		local show=not p.Visible; hideAll(); p.Visible=show
	end)
	return b
end

-------------------------------------------------------------------------------
-- PANEL SHELL
-------------------------------------------------------------------------------
local function makePanel(titleText, w, h)
	local frame=make("Frame",{Size=UDim2.new(0,w or 480,0,h or 440), Position=UDim2.new(0.5,0,0.5,0),
		AnchorPoint=Vector2.new(0.5,0.5), BackgroundColor3=C.Panel, Visible=false}, gui); corner(frame,16)
	local title=make("TextLabel",{Size=UDim2.new(1,0,0,50), BackgroundTransparency=1, Text=titleText,
		TextScaled=true, Font=Enum.Font.GothamBlack, TextColor3=C.Text}, frame); pad(title,10)
	local close=make("TextButton",{Size=UDim2.new(0,36,0,36), Position=UDim2.new(1,-10,0,8),
		AnchorPoint=Vector2.new(1,0), BackgroundColor3=C.Red, Text="✕", TextScaled=true,
		Font=Enum.Font.GothamBold, TextColor3=Color3.new(1,1,1)}, frame); corner(close,10)
	close.MouseButton1Click:Connect(function() frame.Visible=false end)
	local scroll=make("ScrollingFrame",{Size=UDim2.new(1,-24,1,-70), Position=UDim2.new(0,12,0,60),
		BackgroundTransparency=1, BorderSizePixel=0, ScrollBarThickness=6,
		CanvasSize=UDim2.new(0,0,0,0), AutomaticCanvasSize=Enum.AutomaticSize.Y}, frame)
	make("UIListLayout",{Padding=UDim.new(0,8), HorizontalAlignment=Enum.HorizontalAlignment.Center}, scroll)
	return frame, scroll
end

local function listRow(parent,height)
	local row=make("Frame",{Size=UDim2.new(1,-4,0,height or 70), BackgroundColor3=C.Panel2}, parent); corner(row,10)
	local info=make("TextLabel",{Size=UDim2.new(1,-140,1,0), Position=UDim2.new(0,12,0,0), BackgroundTransparency=1,
		Text="", TextXAlignment=Enum.TextXAlignment.Left, TextWrapped=true, Font=Enum.Font.GothamMedium,
		TextColor3=C.Text, TextSize=16}, row)
	local btn=make("TextButton",{Size=UDim2.new(0,120,0,50), Position=UDim2.new(1,-12,0.5,0),
		AnchorPoint=Vector2.new(1,0.5), BackgroundColor3=C.Accent, Text="Buy", TextScaled=true,
		Font=Enum.Font.GothamBold, TextColor3=Color3.new(1,1,1)}, row); corner(btn,10); pad(btn,8)
	return row, info, btn
end
local function sectionHeader(parent,text)
	return make("TextLabel",{Size=UDim2.new(1,-4,0,28), BackgroundTransparency=1, Text=text,
		TextXAlignment=Enum.TextXAlignment.Left, Font=Enum.Font.GothamBold, TextColor3=C.Sub, TextSize=16}, parent)
end

-------------------------------------------------------------------------------
-- SHOP (upgrades)
-------------------------------------------------------------------------------
local shopFrame, shopScroll = makePanel("🛒  Upgrades")
panels.Shop = shopFrame
local shopRows = {}
do
	local order = {}
	for key,cfg in pairs(GameConfig.Upgrades) do table.insert(order,{key=key,o=cfg.Order or 99}) end
	table.sort(order,function(a,b) return a.o<b.o end)
	for _,e in ipairs(order) do
		local _,info,btn = listRow(shopScroll)
		shopRows[e.key] = {info=info,btn=btn}
		btn.MouseButton1Click:Connect(function() R.BuyUpgrade:FireServer(e.key) end)
	end
end

-------------------------------------------------------------------------------
-- PETS (eggs + inventory)
-------------------------------------------------------------------------------
local petsFrame, petsScroll = makePanel("🥚  Pets", 520, 470)
panels.Pets = petsFrame
sectionHeader(petsScroll,"EGGS — hatch for coins")
for _,egg in ipairs(GameConfig.Eggs) do
	local _,info,btn = listRow(petsScroll)
	-- show the best pet in this egg
	local best, bestMult = nil, -1
	for petKey in pairs(egg.Pool) do
		local d = GameConfig.Pets[petKey]
		if d and d.Mult > bestMult then best=d; bestMult=d.Mult end
	end
	info.Text = ("%s — %s coins\nTop pet: %s (+%d%%)"):format(egg.Name, fmt(egg.Cost),
		best and best.Name or "?", math.floor(bestMult*100))
	btn.Text = "Hatch"; btn.BackgroundColor3 = C.Gold; btn.TextColor3 = Color3.fromRGB(40,30,0)
	btn.MouseButton1Click:Connect(function() R.HatchEgg:FireServer(egg.Key) end)
end
local invHeader = sectionHeader(petsScroll,"YOUR PETS")
local invContainer = make("Frame",{Size=UDim2.new(1,-4,0,0), BackgroundTransparency=1,
	AutomaticSize=Enum.AutomaticSize.Y}, petsScroll)
make("UIListLayout",{Padding=UDim.new(0,6), HorizontalAlignment=Enum.HorizontalAlignment.Center}, invContainer)

-------------------------------------------------------------------------------
-- ZONES
-------------------------------------------------------------------------------
local zoneFrame, zoneScroll = makePanel("🗺️  Zones", 480, 470)
panels.Zones = zoneFrame
local zoneRows = {}
for i,zone in ipairs(GameConfig.Zones) do
	local _,info,btn = listRow(zoneScroll)
	zoneRows[i] = {info=info,btn=btn}
	btn.MouseButton1Click:Connect(function()
		if state and state.UnlockedZones[i] then R.Teleport:FireServer(i) else R.UnlockZone:FireServer(i) end
	end)
end

-------------------------------------------------------------------------------
-- REBIRTH
-------------------------------------------------------------------------------
local rebFrame, rebScroll = makePanel("🔁  Rebirth")
panels.Rebirth = rebFrame
local rebInfo = make("TextLabel",{Size=UDim2.new(1,-4,0,190), BackgroundColor3=C.Panel2, Text="",
	TextWrapped=true, Font=Enum.Font.GothamMedium, TextColor3=C.Text, TextSize=18}, rebScroll)
corner(rebInfo,10); pad(rebInfo,14)
local rebBtn = make("TextButton",{Size=UDim2.new(1,-4,0,60), BackgroundColor3=C.Gold, Text="REBIRTH",
	TextScaled=true, Font=Enum.Font.GothamBlack, TextColor3=Color3.fromRGB(40,30,0)}, rebScroll)
corner(rebBtn,12); pad(rebBtn,10)
rebBtn.MouseButton1Click:Connect(function() R.Rebirth:FireServer() end)

-------------------------------------------------------------------------------
-- GEMS (prestige shop)
-------------------------------------------------------------------------------
local gemFrame, gemScroll = makePanel("💎  Prestige Shop")
panels.Gems = gemFrame
sectionHeader(gemScroll,"Permanent upgrades (survive rebirth)")
local gemRows = {}
for _,key in ipairs({"CoinBoost","LuckBoost","PetSlot"}) do
	local _,info,btn = listRow(gemScroll)
	gemRows[key] = {info=info,btn=btn}
	btn.BackgroundColor3 = C.Gem; btn.TextColor3 = Color3.fromRGB(0,30,40)
	btn.MouseButton1Click:Connect(function() R.BuyGemShop:FireServer(key) end)
end

-------------------------------------------------------------------------------
-- STORE (passes + products)
-------------------------------------------------------------------------------
local storeFrame, storeScroll = makePanel("🛍️  Store", 500, 470)
panels.Store = storeFrame
local passRows = {}
sectionHeader(storeScroll,"GAME PASSES")
for _,key in ipairs({"DoubleCoins","AutoCollect","VIP","BigBackpack","TripleHatch","LuckyPass","ExtraSlots"}) do
	local pass = GameConfig.GamePasses[key]
	local _,info,btn = listRow(storeScroll)
	info.Text = ("%s\n%s"):format(pass.Name, pass.Desc)
	btn.BackgroundColor3 = C.Gold; btn.TextColor3 = Color3.fromRGB(40,30,0)
	passRows[key] = {info=info,btn=btn}
	btn.MouseButton1Click:Connect(function() R.BuyPass:FireServer(key) end)
end
sectionHeader(storeScroll,"COINS & GEMS")
for _,key in ipairs({"Coins10k","Coins100k","Coins1m","Gems50","Gems250","Boost2x"}) do
	local prod = GameConfig.DevProducts[key]
	local _,info,btn = listRow(storeScroll)
	local desc = prod.Coins and ("+%s coins"):format(fmt(prod.Coins))
		or prod.Gems and ("+%d gems"):format(prod.Gems)
		or prod.Boost and ("x%d coins for %d min"):format(prod.Boost.Mult, prod.Boost.Minutes) or ""
	info.Text = ("%s\n%s"):format(prod.Name, desc)
	btn.BackgroundColor3 = C.Green
	if prod.Id == 0 then btn.Text="Soon"; btn.BackgroundColor3=C.Panel end
	btn.MouseButton1Click:Connect(function() if prod.Id~=0 then R.BuyProduct:FireServer(key) end end)
end

-------------------------------------------------------------------------------
-- CODES
-------------------------------------------------------------------------------
local codeFrame, codeScroll = makePanel("🎟️  Codes", 440, 300)
panels.Codes = codeFrame
sectionHeader(codeScroll,"Enter a code for free rewards")
local codeBox = make("TextBox",{Size=UDim2.new(1,-4,0,54), BackgroundColor3=C.Panel2, Text="",
	PlaceholderText="type code here...", ClearTextOnFocus=false, Font=Enum.Font.GothamBold,
	TextColor3=C.Text, TextScaled=true}, codeScroll)
corner(codeBox,10); pad(codeBox,10)
local codeBtn = make("TextButton",{Size=UDim2.new(1,-4,0,54), BackgroundColor3=C.Green, Text="REDEEM",
	TextScaled=true, Font=Enum.Font.GothamBlack, TextColor3=Color3.new(1,1,1)}, codeScroll)
corner(codeBtn,10); pad(codeBtn,10)
codeBtn.MouseButton1Click:Connect(function()
	if codeBox.Text ~= "" then R.RedeemCode:FireServer(codeBox.Text); codeBox.Text="" end
end)

-------------------------------------------------------------------------------
-- DAILY
-------------------------------------------------------------------------------
local dailyFrame, dailyScroll = makePanel("🎁  Daily Reward", 480, 360)
panels.Daily = dailyFrame
local dayBoxes = {}
local dayGrid = make("Frame",{Size=UDim2.new(1,-4,0,120), BackgroundTransparency=1}, dailyScroll)
make("UIGridLayout",{CellSize=UDim2.new(0,54,0,110), CellPadding=UDim2.new(0,5,0,5),
	HorizontalAlignment=Enum.HorizontalAlignment.Center}, dayGrid)
for i,reward in ipairs(GameConfig.DailyRewards) do
	local box = make("Frame",{BackgroundColor3=C.Panel2, LayoutOrder=i}, dayGrid); corner(box,8)
	make("TextLabel",{Size=UDim2.new(1,0,0,22), BackgroundTransparency=1, Text="Day "..i,
		Font=Enum.Font.GothamBold, TextColor3=C.Sub, TextScaled=true}, box)
	local rtext = reward.Coins and (fmt(reward.Coins).."💰") or reward.Gems and (reward.Gems.."💎") or "⚡"
	if reward.Boost and reward.Gems then rtext = reward.Gems.."💎\n⚡" end
	make("TextLabel",{Size=UDim2.new(1,0,1,-22), Position=UDim2.new(0,0,0,22), BackgroundTransparency=1,
		Text=rtext, Font=Enum.Font.GothamBlack, TextColor3=C.Text, TextScaled=true, TextWrapped=true}, box)
	dayBoxes[i] = box
end
local dailyBtn = make("TextButton",{Size=UDim2.new(1,-4,0,56), BackgroundColor3=C.Green, Text="CLAIM",
	TextScaled=true, Font=Enum.Font.GothamBlack, TextColor3=Color3.new(1,1,1)}, dailyScroll)
corner(dailyBtn,12); pad(dailyBtn,10)
dailyBtn.MouseButton1Click:Connect(function() R.ClaimDaily:FireServer() end)

-------------------------------------------------------------------------------
-- MENU BUTTONS
-------------------------------------------------------------------------------
menuButton("🛒 Shop",    C.Accent, "Shop")
menuButton("🥚 Pets",    C.Gold,   "Pets")
menuButton("🗺️ Zones",  C.Panel2, "Zones")
menuButton("🔁 Rebirth", C.Green,  "Rebirth")
menuButton("💎 Gems",    C.Gem,    "Gems")
menuButton("🛍️ Store",  C.Red,    "Store")
menuButton("🎟️ Codes",  C.Panel2, "Codes")
menuButton("🎁 Daily",   C.Gold,   "Daily")

-------------------------------------------------------------------------------
-- RENDER
-------------------------------------------------------------------------------
local function afford(ok) return ok and C.Green or C.Red end

local function renderInventory()
	clearRows(invContainer)
	if not state then return end
	-- equipped first, then by mult desc
	local pets = {}
	for _,p in ipairs(state.Pets) do table.insert(pets,p) end
	table.sort(pets,function(a,b)
		local da,db = GameConfig.Pets[a.Key], GameConfig.Pets[b.Key]
		if (a.Equipped) ~= (b.Equipped) then return a.Equipped end
		return (da and da.Mult or 0) > (db and db.Mult or 0)
	end)
	if #pets == 0 then
		make("TextLabel",{Size=UDim2.new(1,-4,0,40), BackgroundTransparency=1,
			Text="No pets yet — hatch an egg!", Font=Enum.Font.GothamMedium, TextColor3=C.Sub,
			TextScaled=true}, invContainer)
		return
	end
	for _,p in ipairs(pets) do
		local def = GameConfig.Pets[p.Key]; if not def then continue end
		local row,info,btn = listRow(invContainer, 60)
		info.Text = ("%s  (+%d%%)\n%s"):format(def.Name, math.floor(def.Mult*100), def.Rarity)
		info.TextColor3 = rarityColor(def.Rarity)
		if p.Equipped then
			btn.Text="Unequip"; btn.BackgroundColor3=C.Red
			btn.MouseButton1Click:Connect(function() R.EquipPet:FireServer(p.Uid, false) end)
		else
			btn.Text="Equip"; btn.BackgroundColor3=C.Accent
			btn.MouseButton1Click:Connect(function() R.EquipPet:FireServer(p.Uid, true) end)
		end
	end
end

local function render()
	if not state then return end
	coinsLabel.Text = fmt(state.Coins)
	gemsLabel.Text  = fmt(state.Gems)
	backLabel.Text  = ("%d/%d"):format(state.Carried, state.Capacity)
	rebLabel.Text   = fmt(state.Rebirths)
	sellBtn.Text    = (state.Carried>=state.Capacity and state.Capacity>0) and "💰  SELL (FULL!)" or "💰  SELL ALL"

	-- boost banner
	if state.Boosts and #state.Boosts>0 then
		local b = state.Boosts[1]
		boostBanner.Visible = true
		boostBanner.Text = ("⚡ x%d COINS — %s"):format(b.Mult, fmtTime(b.Remaining))
	else
		boostBanner.Visible = false
	end

	-- upgrades
	for key,row in pairs(shopRows) do
		local u = state.Upgrades[key]
		if u then
			if u.NextCost then
				row.info.Text = ("%s (Lv %d)\nNow: %s → Next: %s"):format(u.DisplayName,u.Level,fmt(u.CurrentVal),fmt(u.NextVal))
				row.btn.Text = fmt(u.NextCost); row.btn.BackgroundColor3 = afford(state.Coins>=u.NextCost)
			else
				row.info.Text = ("%s (MAX)\nNow: %s"):format(u.DisplayName,fmt(u.CurrentVal))
				row.btn.Text="MAX"; row.btn.BackgroundColor3=C.Panel
			end
		end
	end

	-- zones
	for i,zone in ipairs(GameConfig.Zones) do
		local row = zoneRows[i]
		if state.UnlockedZones[i] then
			row.info.Text = ("%s\nOrb value: %s%s"):format(zone.Name, fmt(zone.OrbValue),
				(i==state.CurrentZone) and "  • HERE" or "")
			row.btn.Text="Go"; row.btn.BackgroundColor3=C.Accent
		else
			row.info.Text = ("%s\nOrb value: %s"):format(zone.Name, fmt(zone.OrbValue))
			row.btn.Text = "Unlock\n"..fmt(zone.UnlockCost); row.btn.BackgroundColor3 = afford(state.Coins>=zone.UnlockCost)
		end
	end

	-- rebirth
	rebInfo.Text = ("Rebirths: %d\nCurrent bonus: +%d%% coins\n\nRebirth wipes coins, upgrades & zones for a PERMANENT coin multiplier AND Gems.\n\nNext rebirth:\n  • +%d%% coin bonus\n  • +%d 💎 Gems"):format(
		state.Rebirths, math.floor((state.RebirthMult-1)*100+0.5),
		math.floor((GameConfig.GetRebirthMultiplier(state.Rebirths+1)-1)*100+0.5), state.RebirthGems)
	local canReb = state.Coins>=state.RebirthCost
	rebBtn.Text = ("REBIRTH  (%s)"):format(fmt(state.RebirthCost))
	rebBtn.BackgroundColor3 = canReb and C.Gold or C.Panel

	-- gem shop
	for key,row in pairs(gemRows) do
		local g = state.GemShop[key]
		if g then
			if g.NextCost then
				row.info.Text = ("%s (Lv %d/%d)"):format(g.DisplayName, g.Level, g.Max)
				row.btn.Text = g.NextCost.." 💎"; row.btn.BackgroundColor3 = (state.Gems>=g.NextCost) and C.Gem or C.Panel
			else
				row.info.Text = ("%s (MAX)"):format(g.DisplayName); row.btn.Text="MAX"; row.btn.BackgroundColor3=C.Panel
			end
		end
	end

	-- passes owned
	for key,row in pairs(passRows) do
		if state.Passes and state.Passes[key] then row.btn.Text="OWNED ✓"; row.btn.BackgroundColor3=C.Panel end
	end

	-- pets header + inventory
	invHeader.Text = ("YOUR PETS (equipped %d/%d)"):format(state.EquippedCount or 0, state.MaxEquipped or 0)
	renderInventory()

	-- daily
	dailyBtn.Text = state.CanClaimDaily and "CLAIM" or "COME BACK LATER"
	dailyBtn.BackgroundColor3 = state.CanClaimDaily and C.Green or C.Panel
	local curDay = ((state.DailyStreak) % #GameConfig.DailyRewards)
	if state.CanClaimDaily then curDay = (state.DailyStreak % #GameConfig.DailyRewards) + 1 end
	for i,box in ipairs(dayBoxes) do
		box.BackgroundColor3 = (i == curDay and state.CanClaimDaily) and C.Gold or C.Panel2
	end
end

R.UpdateUI.OnClientEvent:Connect(function(s) state=s; render() end)

-------------------------------------------------------------------------------
-- TOAST POPUPS
-------------------------------------------------------------------------------
local toastHolder = make("Frame",{Size=UDim2.new(0,320,0,300), Position=UDim2.new(0.5,0,0,120),
	AnchorPoint=Vector2.new(0.5,0), BackgroundTransparency=1}, gui)
make("UIListLayout",{Padding=UDim.new(0,6), HorizontalAlignment=Enum.HorizontalAlignment.Center,
	VerticalAlignment=Enum.VerticalAlignment.Top}, toastHolder)
R.Toast.OnClientEvent:Connect(function(t)
	local lbl = make("TextLabel",{Size=UDim2.new(1,0,0,40), BackgroundColor3=C.Panel, BackgroundTransparency=0.1,
		Text=t.Text, Font=Enum.Font.GothamBlack, TextColor3=t.Color or C.Text, TextScaled=true}, toastHolder)
	corner(lbl,8); pad(lbl,6)
	task.spawn(function()
		task.wait(2.2)
		TweenService:Create(lbl, TweenInfo.new(0.4), {BackgroundTransparency=1, TextTransparency=1}):Play()
		task.wait(0.45); lbl:Destroy()
	end)
end)

-------------------------------------------------------------------------------
-- EGG HATCH REVEAL
-------------------------------------------------------------------------------
R.HatchResult.OnClientEvent:Connect(function(data)
	local overlay = make("Frame",{Size=UDim2.new(1,0,1,0), BackgroundColor3=Color3.new(0,0,0),
		BackgroundTransparency=0.5, ZIndex=50}, gui)
	local card = make("Frame",{Size=UDim2.new(0,360,0,220), Position=UDim2.new(0.5,0,0.5,0),
		AnchorPoint=Vector2.new(0.5,0.5), BackgroundColor3=C.Panel, ZIndex=51}, overlay); corner(card,16)
	make("TextLabel",{Size=UDim2.new(1,0,0,40), BackgroundTransparency=1, Text="🥚 "..(data.Egg or "Egg").." hatched!",
		Font=Enum.Font.GothamBlack, TextColor3=C.Text, TextScaled=true, ZIndex=52}, card)
	local list = make("Frame",{Size=UDim2.new(1,-20,1,-90), Position=UDim2.new(0,10,0,48), BackgroundTransparency=1,
		ZIndex=52}, card)
	make("UIListLayout",{Padding=UDim.new(0,6), HorizontalAlignment=Enum.HorizontalAlignment.Center}, list)
	for _,res in ipairs(data.Results or {}) do
		local line = make("TextLabel",{Size=UDim2.new(1,0,0,40), BackgroundColor3=C.Panel2,
			Text=("%s  •  %s  (+%d%%)"):format(res.Name, res.Rarity, math.floor(res.Mult*100)),
			Font=Enum.Font.GothamBold, TextColor3=rarityColor(res.Rarity), TextScaled=true, ZIndex=52}, list)
		corner(line,8)
	end
	local ok = make("TextButton",{Size=UDim2.new(0,160,0,40), Position=UDim2.new(0.5,0,1,-10),
		AnchorPoint=Vector2.new(0.5,1), BackgroundColor3=C.Green, Text="Nice!", Font=Enum.Font.GothamBlack,
		TextColor3=Color3.new(1,1,1), TextScaled=true, ZIndex=52}, card); corner(ok,10)
	card.Size = UDim2.new(0,0,0,0)
	TweenService:Create(card, TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
		{Size=UDim2.new(0,360,0,220)}):Play()
	ok.MouseButton1Click:Connect(function() overlay:Destroy() end)
	task.delay(5, function() if overlay.Parent then overlay:Destroy() end end)
end)

-------------------------------------------------------------------------------
-- ORBITING PETS
-------------------------------------------------------------------------------
local petParts = {}
local petFolder = Instance.new("Folder"); petFolder.Name="MyPets"; petFolder.Parent = workspace

local function rebuildPetParts()
	for _,p in ipairs(petParts) do p:Destroy() end
	petParts = {}
	if not state then return end
	for _,p in ipairs(state.Pets) do
		if p.Equipped then
			local def = GameConfig.Pets[p.Key]
			local part = Instance.new("Part")
			part.Shape = Enum.PartType.Ball
			part.Size = Vector3.new(1.6,1.6,1.6)
			part.Material = Enum.Material.Neon
			part.Color = rarityColor(def and def.Rarity or "Common")
			part.Anchored = true; part.CanCollide = false; part.CastShadow = false
			part.Parent = petFolder
			local lbl = Instance.new("BillboardGui"); lbl.Size=UDim2.fromScale(3,1); lbl.AlwaysOnTop=true
			lbl.StudsOffset=Vector3.new(0,1.2,0); lbl.Parent=part
			local t = Instance.new("TextLabel"); t.Size=UDim2.fromScale(1,1); t.BackgroundTransparency=1
			t.Font=Enum.Font.GothamBold; t.TextColor3=part.Color; t.TextStrokeTransparency=0
			t.TextScaled=true; t.Text=def and def.Name or "Pet"; t.Parent=lbl
			table.insert(petParts, part)
		end
	end
end

local lastEquipSig = ""
RunService.RenderStepped:Connect(function()
	-- rebuild when equipped set changes
	if state then
		local sig = ""
		for _,p in ipairs(state.Pets) do if p.Equipped then sig = sig..p.Uid.."," end end
		if sig ~= lastEquipSig then lastEquipSig = sig; rebuildPetParts() end
	end
	local char = player.Character
	local hrp = char and char:FindFirstChild("HumanoidRootPart")
	if not hrp then return end
	local n = #petParts
	if n == 0 then return end
	local t = tick()
	for i,part in ipairs(petParts) do
		local ang = (math.pi*2/n)*i + t*1.5
		local radius = 5
		local offset = Vector3.new(math.cos(ang)*radius, 2 + math.sin(t*3+i)*0.6, math.sin(ang)*radius)
		part.CFrame = CFrame.new(hrp.Position + offset)
	end
end)

task.defer(render)
print(("[%s] UI loaded (v2)."):format(GameConfig.GameName))

--[[
	Server  (Script)  ->  ServerScriptService.Server

	Authoritative game brain. Builds the world, runs orbs, and handles:
	  coins, gems, backpack, selling, upgrades, zones, rebirth (grants gems),
	  pets + egg hatching, equipping pets, gem/prestige shop, redeem codes,
	  daily rewards, timed boosts, golden orbs, a global leaderboard podium,
	  DataStore saving, game passes & dev products.

	Self-bootstraps all RemoteEvents/Functions. Paste in, press Play.
]]

local Players            = game:GetService("Players")
local ReplicatedStorage  = game:GetService("ReplicatedStorage")
local DataStoreService   = game:GetService("DataStoreService")
local MarketplaceService = game:GetService("MarketplaceService")
local Workspace          = game:GetService("Workspace")

local GameConfig = require(ReplicatedStorage:WaitForChild("GameConfig"))

-------------------------------------------------------------------------------
-- DATA STORES
-------------------------------------------------------------------------------
local playerStore = DataStoreService:GetDataStore("OrbSim_PlayerData_v2")
local coinsBoard  = DataStoreService:GetOrderedDataStore("OrbSim_CoinsBoard_v2")

-------------------------------------------------------------------------------
-- REMOTES (auto-created)
-------------------------------------------------------------------------------
local Remotes = Instance.new("Folder"); Remotes.Name = "Remotes"; Remotes.Parent = ReplicatedStorage
local function mk(class, name) local r = Instance.new(class); r.Name = name; r.Parent = Remotes; return r end

local RE_UpdateUI   = mk("RemoteEvent", "UpdateUI")
local RE_Sell       = mk("RemoteEvent", "Sell")
local RE_BuyUpgrade = mk("RemoteEvent", "BuyUpgrade")
local RE_UnlockZone = mk("RemoteEvent", "UnlockZone")
local RE_Teleport   = mk("RemoteEvent", "Teleport")
local RE_Rebirth    = mk("RemoteEvent", "Rebirth")
local RE_BuyPass    = mk("RemoteEvent", "BuyPass")
local RE_BuyProduct = mk("RemoteEvent", "BuyProduct")
local RE_HatchEgg   = mk("RemoteEvent", "HatchEgg")    -- client->server (eggKey); server->client result via RE_HatchResult
local RE_HatchResult= mk("RemoteEvent", "HatchResult")
local RE_EquipPet   = mk("RemoteEvent", "EquipPet")    -- (petUid, equip:boolean)
local RE_BuyGemShop = mk("RemoteEvent", "BuyGemShop")  -- (shopKey)
local RE_RedeemCode = mk("RemoteEvent", "RedeemCode")  -- (codeText)
local RE_ClaimDaily = mk("RemoteEvent", "ClaimDaily")
local RE_Toast      = mk("RemoteEvent", "Toast")       -- server->client: {Text, Color}

-------------------------------------------------------------------------------
-- STATE
-------------------------------------------------------------------------------
local sessionData = {}
local zoneCenters = {}

local function defaultData()
	local upgrades = {}
	for key in pairs(GameConfig.Upgrades) do upgrades[key] = 1 end
	local gemShop = {}
	for key in pairs(GameConfig.GemShop) do gemShop[key] = 0 end
	return {
		Coins = GameConfig.StartingCoins,
		Gems = 0,
		Carried = 0,
		CarriedValue = 0,
		Rebirths = 0,
		UpgradeLevels = upgrades,
		UnlockedZones = { [1] = true },
		CurrentZone = 1,
		Passes = {},
		Pets = {},            -- array of { Uid=number, Key=petKey, Equipped=bool }
		NextPetUid = 1,
		GemShopLevels = gemShop,
		Boosts = {},          -- array of { Mult=n, Expires=os.time()+... }
		UsedCodes = {},       -- [codeUpper] = true
		DailyStreak = 0,
		LastDaily = 0,        -- os.time of last claim
	}
end

-------------------------------------------------------------------------------
-- HELPERS
-------------------------------------------------------------------------------
local function upgradeValue(data, key)
	local levels = GameConfig.Upgrades[key].Levels
	local lvl = math.clamp(data.UpgradeLevels[key] or 1, 1, #levels)
	return levels[lvl].Value
end

local function extraEquipSlots(data)
	local n = 0
	if data.Passes.ExtraSlots then n = n + GameConfig.Perks.ExtraSlotsBonus end
	n = n + (data.GemShopLevels.PetSlot or 0)
	return n
end
local function maxEquipped(data) return GameConfig.MaxEquippedPets + extraEquipSlots(data) end

local function backpackCapacity(data)
	local cap = upgradeValue(data, "Backpack")
	if data.Passes.BigBackpack then cap = cap + GameConfig.Perks.BigBackpackBonus end
	return cap
end

local function pruneBoosts(data)
	local now = os.time()
	local kept = {}
	for _, b in ipairs(data.Boosts) do
		if b.Expires > now then table.insert(kept, b) end
	end
	data.Boosts = kept
end

local function boostMultiplier(data)
	pruneBoosts(data)
	local m = 1
	for _, b in ipairs(data.Boosts) do m = m * b.Mult end
	return m
end

local function petBonus(data)
	local sum = 0
	for _, p in ipairs(data.Pets) do
		if p.Equipped then
			local def = GameConfig.Pets[p.Key]
			if def then sum = sum + def.Mult end
		end
	end
	return sum
end

local function gemCoinBoost(data)
	local lvl = data.GemShopLevels.CoinBoost or 0
	return 1 + lvl * GameConfig.GemShop.CoinBoost.PerLevel
end

local function luckValue(data)
	local luck = upgradeValue(data, "Luck")
	luck = luck * (1 + (data.GemShopLevels.LuckBoost or 0) * GameConfig.GemShop.LuckBoost.PerLevel)
	if data.Passes.LuckyPass then luck = luck * (1 + GameConfig.Perks.LuckyPassBonus) end
	return luck
end

local function coinMultiplier(data)
	local mult = upgradeValue(data, "Multiplier")
	mult = mult * GameConfig.GetRebirthMultiplier(data.Rebirths)
	mult = mult * (1 + petBonus(data))
	mult = mult * gemCoinBoost(data)
	mult = mult * boostMultiplier(data)
	if data.Passes.DoubleCoins then mult = mult * GameConfig.Perks.DoubleCoinsMult end
	if data.Passes.VIP         then mult = mult * GameConfig.Perks.VipMult end
	return mult
end

local function ownsPass(player, passKey)
	local pass = GameConfig.GamePasses[passKey]
	if not pass or pass.Id == 0 then return false end
	local ok, owns = pcall(function()
		return MarketplaceService:UserOwnsGamePassAsync(player.UserId, pass.Id)
	end)
	return ok and owns or false
end

local function countEquipped(data)
	local n = 0
	for _, p in ipairs(data.Pets) do if p.Equipped then n = n + 1 end end
	return n
end

local function toast(player, text, color)
	RE_Toast:FireClient(player, { Text = text, Color = color })
end

-------------------------------------------------------------------------------
-- PUSH UI
-------------------------------------------------------------------------------
local function pushUI(player)
	local data = sessionData[player.UserId]
	if not data then return end
	pruneBoosts(data)

	local upgradeInfo = {}
	for key, cfg in pairs(GameConfig.Upgrades) do
		local lvl = data.UpgradeLevels[key] or 1
		local levels = cfg.Levels
		local nxt = levels[lvl + 1]
		upgradeInfo[key] = {
			DisplayName = cfg.DisplayName, Order = cfg.Order,
			Level = lvl, MaxLevel = #levels,
			CurrentVal = levels[lvl].Value,
			NextCost = nxt and nxt.Cost or nil,
			NextVal  = nxt and nxt.Value or nil,
		}
	end

	local gemShopInfo = {}
	for key, cfg in pairs(GameConfig.GemShop) do
		local lvl = data.GemShopLevels[key] or 0
		gemShopInfo[key] = {
			DisplayName = cfg.DisplayName, Level = lvl, Max = cfg.Max,
			NextCost = (lvl < cfg.Max) and GameConfig.GemShopCost(key, lvl) or nil,
		}
	end

	local boostInfo = {}
	local now = os.time()
	for _, b in ipairs(data.Boosts) do
		table.insert(boostInfo, { Mult = b.Mult, Remaining = math.max(0, b.Expires - now) })
	end

	RE_UpdateUI:FireClient(player, {
		Coins = data.Coins, Gems = data.Gems,
		Carried = data.Carried, Capacity = backpackCapacity(data),
		Rebirths = data.Rebirths,
		RebirthCost = GameConfig.GetRebirthCost(data.Rebirths),
		RebirthMult = GameConfig.GetRebirthMultiplier(data.Rebirths),
		RebirthGems = GameConfig.GetRebirthGems(data.Rebirths),
		CurrentZone = data.CurrentZone, UnlockedZones = data.UnlockedZones,
		Upgrades = upgradeInfo, GemShop = gemShopInfo,
		Passes = data.Passes,
		Pets = data.Pets, MaxEquipped = maxEquipped(data), EquippedCount = countEquipped(data),
		Boosts = boostInfo,
		DailyStreak = data.DailyStreak,
		CanClaimDaily = (os.time() - data.LastDaily) >= 20*3600,  -- ~once/day
	})
end

local function updateLeaderstats(player)
	local data = sessionData[player.UserId]
	if not data then return end
	local ls = player:FindFirstChild("leaderstats")
	if not ls then return end
	ls.Coins.Value    = math.clamp(math.floor(data.Coins), 0, 2^31 - 1)
	ls.Rebirths.Value = data.Rebirths
	if ls:FindFirstChild("Gems") then ls.Gems.Value = math.clamp(data.Gems, 0, 2^31 - 1) end
end

-------------------------------------------------------------------------------
-- WORLD
-------------------------------------------------------------------------------
local orbFolder = Instance.new("Folder"); orbFolder.Name = "Orbs"; orbFolder.Parent = Workspace

local function billboardLabel(parent, text, size)
	local bb = Instance.new("BillboardGui")
	bb.Size = size or UDim2.fromScale(14, 3)
	bb.AlwaysOnTop = true
	bb.Parent = parent
	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1,1); lbl.BackgroundTransparency = 1
	lbl.Font = Enum.Font.GothamBlack; lbl.TextColor3 = Color3.new(1,1,1)
	lbl.TextStrokeTransparency = 0; lbl.TextScaled = true; lbl.Text = text
	lbl.Parent = bb
	return lbl
end

local podiumLabels = {}  -- top-N labels to refresh

local function buildWorld()
	local totalLen = (#GameConfig.Zones) * GameConfig.ZoneSpacing + 240
	local floor = Instance.new("Part")
	floor.Name="Floor"; floor.Anchored=true
	floor.Size = Vector3.new(totalLen, 2, 140)
	floor.Position = Vector3.new(totalLen/2 - 120, 0, 0)
	floor.Material = Enum.Material.SmoothPlastic
	floor.Color = Color3.fromRGB(66, 72, 84)
	floor.Parent = Workspace

	local spawn = Instance.new("SpawnLocation")
	spawn.Name="SpawnLocation"; spawn.Anchored=true
	spawn.Size = Vector3.new(12,1,12); spawn.Position = Vector3.new(0,1.5,0)
	spawn.Color = Color3.fromRGB(255,255,255); spawn.Neutral=true; spawn.Duration=0
	spawn.Parent = Workspace

	for i, zone in ipairs(GameConfig.Zones) do
		local cx = (i-1) * GameConfig.ZoneSpacing
		zoneCenters[i] = Vector3.new(cx, 0, 0)

		local pad = Instance.new("Part")
		pad.Name="ZonePad_"..i; pad.Anchored=true
		pad.Size = Vector3.new(GameConfig.ZoneRadius*2, 1, 110)
		pad.Position = Vector3.new(cx, 1, 0)
		pad.Material = Enum.Material.Neon; pad.Color = zone.Color; pad.Transparency = 0.6
		pad.Parent = Workspace

		local sign = Instance.new("Part")
		sign.Anchored=true; sign.CanCollide=false; sign.Size=Vector3.new(.5,.5,.5)
		sign.Transparency=1; sign.Position=Vector3.new(cx, 16, -46); sign.Parent=Workspace
		billboardLabel(sign, ("%s\nOrb Value: %d"):format(zone.Name, zone.OrbValue))
	end

	-- SELL PAD
	local sell = Instance.new("Part")
	sell.Name="SellPad"; sell.Anchored=true
	sell.Size=Vector3.new(18,1,18); sell.Position=Vector3.new(0,1.5,36)
	sell.Material=Enum.Material.Neon; sell.Color=Color3.fromRGB(70,200,90); sell.Parent=Workspace
	local slbl = billboardLabel(sell, "💰 SELL", UDim2.fromScale(10,2.5))
	slbl.Parent.StudsOffset = Vector3.new(0,4,0)
	sell.Touched:Connect(function(hit)
		local pl = Players:GetPlayerFromCharacter(hit.Parent)
		if pl then sellPlayer(pl) end
	end)

	-- GLOBAL LEADERBOARD PODIUM (behind spawn)
	local board = Instance.new("Part")
	board.Name="Leaderboard"; board.Anchored=true
	board.Size=Vector3.new(26,16,1); board.Position=Vector3.new(0,10,-60)
	board.Material=Enum.Material.SmoothPlastic; board.Color=Color3.fromRGB(20,24,34); board.Parent=Workspace
	local sg = Instance.new("SurfaceGui"); sg.Face=Enum.NormalId.Front
	sg.CanvasSize = Vector2.new(520, 320); sg.Parent = board
	local title = Instance.new("TextLabel")
	title.Size=UDim2.new(1,0,0,52); title.BackgroundTransparency=1
	title.Font=Enum.Font.GothamBlack; title.TextColor3=Color3.fromRGB(255,215,80)
	title.TextScaled=true; title.Text="🏆 TOP COLLECTORS"; title.Parent=sg
	local holder = Instance.new("Frame")
	holder.Size=UDim2.new(1,-20,1,-60); holder.Position=UDim2.new(0,10,0,56)
	holder.BackgroundTransparency=1; holder.Parent=sg
	local ll = Instance.new("UIListLayout"); ll.Padding=UDim.new(0,4); ll.Parent=holder
	for i=1,10 do
		local row = Instance.new("TextLabel")
		row.Size=UDim2.new(1,0,0,24); row.BackgroundTransparency=1
		row.Font=Enum.Font.GothamBold; row.TextColor3=Color3.new(1,1,1)
		row.TextScaled=true; row.TextXAlignment=Enum.TextXAlignment.Left
		row.Text=("%d.  —"):format(i); row.LayoutOrder=i; row.Parent=holder
		podiumLabels[i] = row
	end
end

-------------------------------------------------------------------------------
-- ORBS
-------------------------------------------------------------------------------
local function spawnOrb(zoneIndex)
	local zone = GameConfig.Zones[zoneIndex]
	local center = zoneCenters[zoneIndex]
	if not center then return end

	local orb = Instance.new("Part")
	orb.Name="Orb"; orb.Shape=Enum.PartType.Ball
	orb.Material=Enum.Material.Neon; orb.Anchored=true; orb.CanCollide=false
	orb:SetAttribute("Zone", zoneIndex)

	-- golden chance scales a bit with the richest online luck? keep simple: flat base
	local golden = math.random() < GameConfig.GoldenOrb.BaseChance
	if golden then
		orb.Size = Vector3.new(3,3,3) * GameConfig.GoldenOrb.SizeMult
		orb.Color = GameConfig.GoldenOrb.Color
		orb:SetAttribute("Value", math.floor(zone.OrbValue * GameConfig.GoldenOrb.ValueMult))
		orb:SetAttribute("Golden", true)
	else
		orb.Size = Vector3.new(3,3,3)
		orb.Color = zone.Color
		orb:SetAttribute("Value", zone.OrbValue)
	end

	orb.Position = Vector3.new(
		center.X + math.random(-GameConfig.ZoneRadius, GameConfig.ZoneRadius),
		4, math.random(-46, 46))
	orb.Parent = orbFolder

	orb.Touched:Connect(function(hit)
		local pl = Players:GetPlayerFromCharacter(hit.Parent)
		if pl and orb.Parent then collectOrb(pl, orb) end
	end)
end

local function orbsInZone(zoneIndex)
	local n = 0
	for _, orb in ipairs(orbFolder:GetChildren()) do
		if orb:GetAttribute("Zone") == zoneIndex then n += 1 end
	end
	return n
end

local function orbMaintainer()
	while true do
		for i=1,#GameConfig.Zones do
			local missing = GameConfig.OrbsPerZone - orbsInZone(i)
			for _=1, math.max(0, missing) do spawnOrb(i) end
		end
		task.wait(1.5)
	end
end

-------------------------------------------------------------------------------
-- CORE ACTIONS
-------------------------------------------------------------------------------
function collectOrb(player, orb)
	local data = sessionData[player.UserId]
	if not data then return end
	local zoneIndex = orb:GetAttribute("Zone")
	if not data.UnlockedZones[zoneIndex] then return end
	if data.Carried >= backpackCapacity(data) then return end
	local value = orb:GetAttribute("Value") or GameConfig.Zones[zoneIndex].OrbValue
	orb:Destroy()
	data.Carried = math.min(data.Carried + 1, backpackCapacity(data))
	data.CarriedValue = data.CarriedValue + value
	pushUI(player)
end

function sellPlayer(player)
	local data = sessionData[player.UserId]
	if not data or data.Carried <= 0 then return end
	local gained = math.floor(data.CarriedValue * coinMultiplier(data))
	data.Coins = data.Coins + gained
	data.Carried = 0; data.CarriedValue = 0
	updateLeaderstats(player)
	pushUI(player)
	toast(player, ("+%s coins"):format(gained), Color3.fromRGB(255,215,80))
end

local function buyUpgrade(player, key)
	local data = sessionData[player.UserId]
	if not data then return end
	local cfg = GameConfig.Upgrades[key]; if not cfg then return end
	local lvl = data.UpgradeLevels[key] or 1
	local nxt = cfg.Levels[lvl+1]
	if not nxt or data.Coins < nxt.Cost then return end
	data.Coins = data.Coins - nxt.Cost
	data.UpgradeLevels[key] = lvl + 1
	if key == "Speed" then
		local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
		if hum then hum.WalkSpeed = upgradeValue(data, "Speed") end
	end
	updateLeaderstats(player); pushUI(player)
end

local function unlockZone(player, i)
	local data = sessionData[player.UserId]
	if not data then return end
	local zone = GameConfig.Zones[i]; if not zone then return end
	if data.UnlockedZones[i] or data.Coins < zone.UnlockCost then return end
	data.Coins = data.Coins - zone.UnlockCost
	data.UnlockedZones[i] = true
	updateLeaderstats(player); pushUI(player)
	toast(player, ("Unlocked %s!"):format(zone.Name), zone.Color)
end

local function teleportTo(player, i)
	local data = sessionData[player.UserId]
	if not data or not data.UnlockedZones[i] then return end
	local center = zoneCenters[i]
	local hrp = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if center and hrp then
		hrp.CFrame = CFrame.new(center + Vector3.new(0,6,0))
		data.CurrentZone = i; pushUI(player)
	end
end

local function doRebirth(player)
	local data = sessionData[player.UserId]
	if not data then return end
	local cost = GameConfig.GetRebirthCost(data.Rebirths)
	if data.Coins < cost then return end
	local gems = GameConfig.GetRebirthGems(data.Rebirths)
	data.Rebirths = data.Rebirths + 1
	data.Gems = data.Gems + gems
	data.Coins = 0; data.Carried = 0; data.CarriedValue = 0
	for key in pairs(GameConfig.Upgrades) do data.UpgradeLevels[key] = 1 end
	data.UnlockedZones = { [1] = true }; data.CurrentZone = 1
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if hum then hum.WalkSpeed = upgradeValue(data, "Speed") end
	updateLeaderstats(player); pushUI(player)
	toast(player, ("Rebirth! +%d Gems"):format(gems), Color3.fromRGB(120,230,255))
end

-------------------------------------------------------------------------------
-- PETS & EGGS
-------------------------------------------------------------------------------
local function rollPet(eggDef, data)
	-- weighted roll; Luck shifts weight toward rarer (non-Common) pets
	local luck = luckValue(data)
	local total, weighted = 0, {}
	for petKey, weight in pairs(eggDef.Pool) do
		local def = GameConfig.Pets[petKey]
		local w = weight
		if def and def.Rarity ~= "Common" then
			w = w * (1 + (luck - 1) * 0.5)   -- luck boosts rare odds
		end
		total = total + w
		table.insert(weighted, { Key = petKey, W = w })
	end
	local r = math.random() * total
	local acc = 0
	for _, e in ipairs(weighted) do
		acc = acc + e.W
		if r <= acc then return e.Key end
	end
	return weighted[#weighted] and weighted[#weighted].Key
end

local function hatchEgg(player, eggKey)
	local data = sessionData[player.UserId]
	if not data then return end
	local eggDef
	for _, e in ipairs(GameConfig.Eggs) do if e.Key == eggKey then eggDef = e break end end
	if not eggDef then return end

	local count = 1
	if data.Passes.TripleHatch then count = GameConfig.Perks.TripleHatchCount end
	local totalCost = eggDef.Cost * count
	if data.Coins < totalCost then
		-- try a single if can't afford triple
		if data.Coins >= eggDef.Cost then count = 1; totalCost = eggDef.Cost
		else return end
	end

	data.Coins = data.Coins - totalCost
	local results = {}
	for _=1, count do
		local petKey = rollPet(eggDef, data)
		if petKey then
			local uid = data.NextPetUid
			data.NextPetUid = data.NextPetUid + 1
			table.insert(data.Pets, { Uid = uid, Key = petKey, Equipped = false })
			-- auto-equip if there's a free slot
			if countEquipped(data) < maxEquipped(data) then
				data.Pets[#data.Pets].Equipped = true
			end
			local def = GameConfig.Pets[petKey]
			table.insert(results, { Key = petKey, Name = def.Name, Rarity = def.Rarity, Mult = def.Mult })
		end
	end

	updateLeaderstats(player)
	RE_HatchResult:FireClient(player, { Egg = eggDef.Name, Results = results })
	pushUI(player)
end

local function setEquip(player, uid, equip)
	local data = sessionData[player.UserId]
	if not data then return end
	for _, p in ipairs(data.Pets) do
		if p.Uid == uid then
			if equip then
				if countEquipped(data) >= maxEquipped(data) then
					toast(player, "All pet slots full!", Color3.fromRGB(230,90,90))
					return
				end
				p.Equipped = true
			else
				p.Equipped = false
			end
			break
		end
	end
	pushUI(player)
end

-------------------------------------------------------------------------------
-- GEM SHOP
-------------------------------------------------------------------------------
local function buyGemShop(player, key)
	local data = sessionData[player.UserId]
	if not data then return end
	local cfg = GameConfig.GemShop[key]; if not cfg then return end
	local lvl = data.GemShopLevels[key] or 0
	if lvl >= cfg.Max then return end
	local cost = GameConfig.GemShopCost(key, lvl)
	if data.Gems < cost then return end
	data.Gems = data.Gems - cost
	data.GemShopLevels[key] = lvl + 1
	updateLeaderstats(player); pushUI(player)
end

-------------------------------------------------------------------------------
-- CODES & DAILY
-------------------------------------------------------------------------------
local function grantReward(player, reward)
	local data = sessionData[player.UserId]
	if not data then return end
	if reward.Coins then data.Coins = data.Coins + reward.Coins end
	if reward.Gems  then data.Gems = data.Gems + reward.Gems end
	if reward.Boost then
		table.insert(data.Boosts, { Mult = reward.Boost.Mult, Expires = os.time() + reward.Boost.Minutes*60 })
		if #data.Boosts > GameConfig.Boosts.MaxStacked then table.remove(data.Boosts, 1) end
	end
end

local function redeemCode(player, codeText)
	local data = sessionData[player.UserId]
	if not data or type(codeText) ~= "string" then return end
	local code = string.upper((codeText:gsub("%s", "")))
	local reward = GameConfig.Codes[code]
	if not reward then toast(player, "Invalid code", Color3.fromRGB(230,90,90)); return end
	if data.UsedCodes[code] then toast(player, "Code already used", Color3.fromRGB(230,160,60)); return end
	data.UsedCodes[code] = true
	grantReward(player, reward)
	updateLeaderstats(player); pushUI(player)
	toast(player, "Code redeemed! 🎉", Color3.fromRGB(90,230,120))
end

local function claimDaily(player)
	local data = sessionData[player.UserId]
	if not data then return end
	local now = os.time()
	local since = now - data.LastDaily
	if since < 20*3600 then
		toast(player, "Come back tomorrow!", Color3.fromRGB(230,160,60)); return
	end
	-- streak continues if within ~2 days, else resets
	if since <= 48*3600 and data.DailyStreak > 0 then
		data.DailyStreak = data.DailyStreak + 1
	else
		data.DailyStreak = 1
	end
	local day = ((data.DailyStreak - 1) % #GameConfig.DailyRewards) + 1
	local reward = GameConfig.DailyRewards[day]
	data.LastDaily = now
	grantReward(player, reward)
	updateLeaderstats(player); pushUI(player)
	toast(player, ("Daily Day %d claimed!"):format(day), Color3.fromRGB(120,230,255))
end

-------------------------------------------------------------------------------
-- AUTO COLLECT
-------------------------------------------------------------------------------
local function autoCollectLoop()
	while true do
		for _, player in ipairs(Players:GetPlayers()) do
			local data = sessionData[player.UserId]
			if data and data.Passes.AutoCollect then
				local hrp = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				if hrp then
					local range = GameConfig.Perks.AutoCollectRange
					for _, orb in ipairs(orbFolder:GetChildren()) do
						if orb.Parent and (orb.Position - hrp.Position).Magnitude <= range then
							collectOrb(player, orb)
						end
					end
				end
			end
		end
		task.wait(0.4)
	end
end

-------------------------------------------------------------------------------
-- LEADERBOARD PODIUM REFRESH
-------------------------------------------------------------------------------
local function refreshPodium()
	while true do
		local ok, pages = pcall(function()
			return coinsBoard:GetSortedAsync(false, 10)
		end)
		if ok and pages then
			local top = pages:GetCurrentPage()
			for i=1,10 do
				local row = podiumLabels[i]
				if row then
					local entry = top[i]
					if entry then
						local uid = tonumber((tostring(entry.key):gsub("u_","")))
						local name = "Player"
						local okn, n = pcall(function() return Players:GetNameFromUserIdAsync(uid) end)
						if okn and n then name = n end
						row.Text = ("%d.  %s — %s"):format(i, name, tostring(entry.value))
					else
						row.Text = ("%d.  —"):format(i)
					end
				end
			end
		end
		task.wait(60)
	end
end

-------------------------------------------------------------------------------
-- MONETIZATION
-------------------------------------------------------------------------------
local function refreshPasses(player)
	local data = sessionData[player.UserId]
	if not data then return end
	for key, pass in pairs(GameConfig.GamePasses) do
		if pass.Id ~= 0 then data.Passes[key] = ownsPass(player, key) end
	end
	if data.Passes.VIP then
		local hrp = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if hrp and not hrp:FindFirstChild("VIPTrail") then
			local a0 = Instance.new("Attachment"); a0.Name="VIP_A0"; a0.Position=Vector3.new(0,1,0); a0.Parent=hrp
			local a1 = Instance.new("Attachment"); a1.Name="VIP_A1"; a1.Position=Vector3.new(0,-1,0); a1.Parent=hrp
			local trail = Instance.new("Trail")
			trail.Name="VIPTrail"; trail.Attachment0=a0; trail.Attachment1=a1
			trail.Color = ColorSequence.new(Color3.fromRGB(255,215,90))
			trail.Lifetime = 0.6; trail.Parent = hrp
		end
	end
end

RE_BuyPass.OnServerEvent:Connect(function(player, passKey)
	local pass = GameConfig.GamePasses[passKey]
	if pass and pass.Id ~= 0 then MarketplaceService:PromptGamePassPurchase(player, pass.Id) end
end)

MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, passId, bought)
	if bought then refreshPasses(player); pushUI(player) end
end)

RE_BuyProduct.OnServerEvent:Connect(function(player, productKey)
	local prod = GameConfig.DevProducts[productKey]
	if prod and prod.Id ~= 0 then MarketplaceService:PromptProductPurchase(player, prod.Id) end
end)

MarketplaceService.ProcessReceipt = function(receipt)
	local player = Players:GetPlayerByUserId(receipt.PlayerId)
	if not player then return Enum.ProductPurchaseDecision.NotProcessedYet end
	local data = sessionData[player.UserId]
	if not data then return Enum.ProductPurchaseDecision.NotProcessedYet end
	for _, prod in pairs(GameConfig.DevProducts) do
		if prod.Id == receipt.ProductId then
			if prod.Coins then data.Coins = data.Coins + prod.Coins end
			if prod.Gems  then data.Gems = data.Gems + prod.Gems end
			if prod.Boost then grantReward(player, { Boost = prod.Boost }) end
			updateLeaderstats(player); pushUI(player)
			return Enum.ProductPurchaseDecision.PurchaseGranted
		end
	end
	return Enum.ProductPurchaseDecision.PurchaseGranted
end

-------------------------------------------------------------------------------
-- REMOTE HANDLERS
-------------------------------------------------------------------------------
RE_Sell.OnServerEvent:Connect(function(p) sellPlayer(p) end)
RE_BuyUpgrade.OnServerEvent:Connect(function(p, k) buyUpgrade(p, k) end)
RE_UnlockZone.OnServerEvent:Connect(function(p, i) unlockZone(p, i) end)
RE_Teleport.OnServerEvent:Connect(function(p, i) teleportTo(p, i) end)
RE_Rebirth.OnServerEvent:Connect(function(p) doRebirth(p) end)
RE_HatchEgg.OnServerEvent:Connect(function(p, k) hatchEgg(p, k) end)
RE_EquipPet.OnServerEvent:Connect(function(p, uid, eq) setEquip(p, uid, eq and true or false) end)
RE_BuyGemShop.OnServerEvent:Connect(function(p, k) buyGemShop(p, k) end)
RE_RedeemCode.OnServerEvent:Connect(function(p, c) redeemCode(p, c) end)
RE_ClaimDaily.OnServerEvent:Connect(function(p) claimDaily(p) end)

-------------------------------------------------------------------------------
-- SAVE / LOAD
-------------------------------------------------------------------------------
local function loadData(player)
	local key = "u_"..player.UserId
	local ok, saved = pcall(function() return playerStore:GetAsync(key) end)
	local data = defaultData()
	if ok and typeof(saved) == "table" then
		data.Coins = saved.Coins or 0
		data.Gems = saved.Gems or 0
		data.Rebirths = saved.Rebirths or 0
		data.CurrentZone = saved.CurrentZone or 1
		data.NextPetUid = saved.NextPetUid or 1
		data.DailyStreak = saved.DailyStreak or 0
		data.LastDaily = saved.LastDaily or 0
		if typeof(saved.UpgradeLevels) == "table" then
			for k in pairs(GameConfig.Upgrades) do data.UpgradeLevels[k] = saved.UpgradeLevels[k] or 1 end
		end
		if typeof(saved.UnlockedZones) == "table" then data.UnlockedZones = saved.UnlockedZones; data.UnlockedZones[1]=true end
		if typeof(saved.GemShopLevels) == "table" then
			for k in pairs(GameConfig.GemShop) do data.GemShopLevels[k] = saved.GemShopLevels[k] or 0 end
		end
		if typeof(saved.Pets) == "table" then
			for _, p in ipairs(saved.Pets) do
				if GameConfig.Pets[p.Key] then
					table.insert(data.Pets, { Uid = p.Uid or data.NextPetUid, Key = p.Key, Equipped = p.Equipped and true or false })
					if (p.Uid or 0) >= data.NextPetUid then data.NextPetUid = p.Uid + 1 end
				end
			end
		end
		if typeof(saved.UsedCodes) == "table" then data.UsedCodes = saved.UsedCodes end
		-- boosts are intentionally not persisted (timed); fresh each session
	end
	sessionData[player.UserId] = data
end

local function saveData(player)
	local data = sessionData[player.UserId]
	if not data then return end
	local key = "u_"..player.UserId
	local payload = {
		Coins = data.Coins, Gems = data.Gems, Rebirths = data.Rebirths,
		CurrentZone = data.CurrentZone, UpgradeLevels = data.UpgradeLevels,
		UnlockedZones = data.UnlockedZones, GemShopLevels = data.GemShopLevels,
		Pets = data.Pets, NextPetUid = data.NextPetUid,
		UsedCodes = data.UsedCodes, DailyStreak = data.DailyStreak, LastDaily = data.LastDaily,
	}
	pcall(function() playerStore:SetAsync(key, payload) end)
	pcall(function() coinsBoard:SetAsync(key, math.clamp(math.floor(data.Coins), 0, 2^31 - 1)) end)
end

-------------------------------------------------------------------------------
-- LIFECYCLE
-------------------------------------------------------------------------------
Players.PlayerAdded:Connect(function(player)
	loadData(player)
	local ls = Instance.new("Folder"); ls.Name="leaderstats"; ls.Parent=player
	local coins = Instance.new("IntValue"); coins.Name="Coins"; coins.Parent=ls
	local gems  = Instance.new("IntValue"); gems.Name="Gems"; gems.Parent=ls
	local reb   = Instance.new("IntValue"); reb.Name="Rebirths"; reb.Parent=ls
	updateLeaderstats(player)

	player.CharacterAdded:Connect(function(char)
		local hum = char:WaitForChild("Humanoid")
		local data = sessionData[player.UserId]
		if data then hum.WalkSpeed = upgradeValue(data, "Speed") end
		task.wait(1)
		refreshPasses(player); pushUI(player)
	end)

	task.defer(function() refreshPasses(player); pushUI(player) end)
end)

Players.PlayerRemoving:Connect(function(player)
	saveData(player)
	sessionData[player.UserId] = nil
end)

game:BindToClose(function()
	for _, player in ipairs(Players:GetPlayers()) do saveData(player) end
	task.wait(1)
end)

task.spawn(function()
	while true do
		task.wait(GameConfig.AutoSaveSeconds)
		for _, player in ipairs(Players:GetPlayers()) do saveData(player) end
	end
end)

-- periodic UI refresh so boost timers tick down on clients
task.spawn(function()
	while true do
		task.wait(5)
		for _, player in ipairs(Players:GetPlayers()) do
			if sessionData[player.UserId] then pushUI(player) end
		end
	end
end)

-------------------------------------------------------------------------------
-- BOOT
-------------------------------------------------------------------------------
buildWorld()
task.spawn(orbMaintainer)
task.spawn(autoCollectLoop)
task.spawn(refreshPodium)
print(("[%s] Server ready (v2)."):format(GameConfig.GameName))

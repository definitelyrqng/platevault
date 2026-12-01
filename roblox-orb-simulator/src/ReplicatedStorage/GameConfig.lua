--[[
	GameConfig  (ModuleScript)  ->  ReplicatedStorage.GameConfig

	Every tunable number lives here: zones, upgrades, pets, eggs, rarities,
	gems / prestige shop, codes, daily rewards, boosts, and all monetization.
	Balance the entire game from this one file.
]]

local GameConfig = {}

-------------------------------------------------------------------------------
-- GENERAL
-------------------------------------------------------------------------------
GameConfig.GameName         = "Orb Collector Simulator"
GameConfig.StartingCoins    = 0
GameConfig.AutoSaveSeconds  = 60
GameConfig.MaxEquippedPets  = 4     -- base equip slots (passes add more)

-------------------------------------------------------------------------------
-- ZONES  (12)
-- Positions are auto-laid in a line. Higher zones = pricier unlock, richer orbs.
-------------------------------------------------------------------------------
GameConfig.OrbsPerZone = 25
GameConfig.ZoneSpacing = 150
GameConfig.ZoneRadius  = 48

GameConfig.Zones = {
	{ Name = "Grassy Fields",  UnlockCost = 0,            OrbValue = 1,       Color = Color3.fromRGB(120, 220, 120) },
	{ Name = "Crystal Cave",   UnlockCost = 2500,         OrbValue = 8,       Color = Color3.fromRGB(120, 200, 255) },
	{ Name = "Lava Pits",      UnlockCost = 25000,        OrbValue = 45,      Color = Color3.fromRGB(255, 130, 90)  },
	{ Name = "Frost Peak",     UnlockCost = 250000,       OrbValue = 260,     Color = Color3.fromRGB(190, 240, 255) },
	{ Name = "Void Rift",      UnlockCost = 3000000,      OrbValue = 1500,    Color = Color3.fromRGB(180, 120, 255) },
	{ Name = "Golden City",    UnlockCost = 40000000,     OrbValue = 9000,    Color = Color3.fromRGB(255, 215, 90)  },
	{ Name = "Candy Land",     UnlockCost = 500000000,    OrbValue = 55000,   Color = Color3.fromRGB(255, 150, 210) },
	{ Name = "Toxic Swamp",    UnlockCost = 7e9,          OrbValue = 340000,  Color = Color3.fromRGB(150, 230, 80)  },
	{ Name = "Clockwork City", UnlockCost = 9e10,         OrbValue = 2.1e6,   Color = Color3.fromRGB(210, 180, 140) },
	{ Name = "Nebula",         UnlockCost = 1.2e12,       OrbValue = 1.4e7,   Color = Color3.fromRGB(150, 120, 255) },
	{ Name = "Dragon's Lair",  UnlockCost = 1.6e13,       OrbValue = 9e7,     Color = Color3.fromRGB(255, 90, 70)   },
	{ Name = "Heaven's Gate",  UnlockCost = 2e14,         OrbValue = 6e8,     Color = Color3.fromRGB(255, 250, 200) },
}

-- Golden orbs: rare, worth a fortune
GameConfig.GoldenOrb = {
	BaseChance = 0.02,   -- 2% of orbs, before Luck
	ValueMult  = 25,
	Color      = Color3.fromRGB(255, 225, 60),
	SizeMult   = 1.6,
}

-------------------------------------------------------------------------------
-- UPGRADES
-------------------------------------------------------------------------------
GameConfig.Upgrades = {
	Backpack = {
		DisplayName = "Backpack", Order = 1,
		Levels = {
			{Cost=0,Value=15},{Cost=150,Value=30},{Cost=600,Value=60},{Cost=3000,Value=120},
			{Cost=12000,Value=250},{Cost=60000,Value=500},{Cost=300000,Value=1000},
			{Cost=1500000,Value=2500},{Cost=9000000,Value=6000},{Cost=6e7,Value=15000},
			{Cost=4e8,Value=40000},{Cost=3e9,Value=100000},
		},
	},
	Multiplier = {
		DisplayName = "Coin Multiplier", Order = 2,
		Levels = {
			{Cost=0,Value=1},{Cost=500,Value=2},{Cost=2500,Value=3},{Cost=15000,Value=5},
			{Cost=80000,Value=8},{Cost=400000,Value=12},{Cost=2000000,Value=18},{Cost=12000000,Value=30},
			{Cost=8e7,Value=50},{Cost=6e8,Value=85},{Cost=5e9,Value=140},{Cost=4e10,Value=240},
		},
	},
	Speed = {
		DisplayName = "Walk Speed", Order = 3,
		Levels = {
			{Cost=0,Value=16},{Cost=300,Value=20},{Cost=1500,Value=24},{Cost=9000,Value=30},
			{Cost=50000,Value=38},{Cost=250000,Value=48},{Cost=1200000,Value=60},{Cost=1e7,Value=75},
			{Cost=1e8,Value=95},{Cost=1e9,Value=120},
		},
	},
	Luck = {
		DisplayName = "Luck", Order = 4,  -- boosts golden-orb chance & rare hatches
		Levels = {
			{Cost=0,Value=1},{Cost=1000,Value=1.5},{Cost=8000,Value=2},{Cost=60000,Value=3},
			{Cost=400000,Value=4.5},{Cost=3000000,Value=6.5},{Cost=2.5e7,Value=9},{Cost=2e8,Value=13},
			{Cost=1.5e9,Value=20},{Cost=1e10,Value=30},
		},
	},
}

-------------------------------------------------------------------------------
-- REBIRTH  (now also grants Gems for the prestige shop)
-------------------------------------------------------------------------------
GameConfig.Rebirth = {
	BaseCost = 50000, CostGrowth = 2.2, MultPerRebirth = 0.5,
	GemsBase = 5, GemsPerRebirth = 2,   -- gems you earn = GemsBase + rebirths*GemsPerRebirth
}
function GameConfig.GetRebirthCost(r) return math.floor(GameConfig.Rebirth.BaseCost * (GameConfig.Rebirth.CostGrowth ^ r)) end
function GameConfig.GetRebirthMultiplier(r) return 1 + (r * GameConfig.Rebirth.MultPerRebirth) end
function GameConfig.GetRebirthGems(r) return GameConfig.Rebirth.GemsBase + r * GameConfig.Rebirth.GemsPerRebirth end

-------------------------------------------------------------------------------
-- GEM / PRESTIGE SHOP  (permanent, bought with Gems, survives rebirth)
-------------------------------------------------------------------------------
GameConfig.GemShop = {
	CoinBoost = { DisplayName="+10% Coins", CostBase=5,  CostGrowth=1.6, Max=50, PerLevel=0.10 },
	LuckBoost = { DisplayName="+10% Luck",  CostBase=5,  CostGrowth=1.6, Max=50, PerLevel=0.10 },
	PetSlot   = { DisplayName="+1 Pet Slot",CostBase=25, CostGrowth=2.0, Max=6,  PerLevel=1    },
}
function GameConfig.GemShopCost(key, level)
	local s = GameConfig.GemShop[key]
	return math.floor(s.CostBase * (s.CostGrowth ^ level))
end

-------------------------------------------------------------------------------
-- RARITIES
-------------------------------------------------------------------------------
GameConfig.Rarities = {
	Common    = { Color = Color3.fromRGB(180,185,195) },
	Uncommon  = { Color = Color3.fromRGB(90,210,120)  },
	Rare      = { Color = Color3.fromRGB(80,150,255)  },
	Epic      = { Color = Color3.fromRGB(180,100,255) },
	Legendary = { Color = Color3.fromRGB(255,200,60)  },
	Mythic    = { Color = Color3.fromRGB(255,80,90)   },
}

-------------------------------------------------------------------------------
-- PETS  (Mult = additive coin bonus, e.g. 0.20 = +20% coins while equipped)
-------------------------------------------------------------------------------
GameConfig.Pets = {
	-- Basic egg
	Pebble   = {Name="Pebble",   Rarity="Common",    Mult=0.05},
	Sprout   = {Name="Sprout",   Rarity="Uncommon",  Mult=0.10},
	Bunny    = {Name="Bunny",    Rarity="Rare",      Mult=0.20},
	-- Cave egg
	Bat      = {Name="Bat",      Rarity="Uncommon",  Mult=0.15},
	Crystal  = {Name="Crystal",  Rarity="Rare",      Mult=0.30},
	Golem    = {Name="Golem",    Rarity="Epic",      Mult=0.50},
	-- Lava egg
	Ember    = {Name="Ember",    Rarity="Rare",      Mult=0.40},
	Magma    = {Name="Magma",    Rarity="Epic",      Mult=0.75},
	Phoenix  = {Name="Phoenix",  Rarity="Legendary", Mult=1.25},
	-- Frost egg
	Yeti     = {Name="Yeti",     Rarity="Epic",      Mult=1.00},
	IceWyrm  = {Name="Ice Wyrm", Rarity="Legendary", Mult=2.00},
	Glacier  = {Name="Glacier",  Rarity="Legendary", Mult=3.00},
	-- Void egg
	Shade    = {Name="Shade",    Rarity="Legendary", Mult=4.00},
	Reaper   = {Name="Reaper",   Rarity="Mythic",    Mult=7.00},
	VoidLord = {Name="Void Lord",Rarity="Mythic",    Mult=10.0},
	-- Golden egg
	GoldPup  = {Name="Gold Pup", Rarity="Mythic",    Mult=15.0},
	KingMidas= {Name="King Midas",Rarity="Mythic",   Mult=25.0},
	Celestial= {Name="Celestial",Rarity="Mythic",    Mult=50.0, Secret=true},
}

-------------------------------------------------------------------------------
-- EGGS  (Cost in coins; Pool = {petKey = weight}; higher zone = better eggs)
-------------------------------------------------------------------------------
GameConfig.Eggs = {
	{ Key="Basic",  Name="Basic Egg",  Cost=100,      Pool={Pebble=70, Sprout=25, Bunny=5} },
	{ Key="Cave",   Name="Cave Egg",   Cost=5000,     Pool={Bat=65, Crystal=28, Golem=7} },
	{ Key="Lava",   Name="Lava Egg",   Cost=50000,    Pool={Ember=62, Magma=30, Phoenix=8} },
	{ Key="Frost",  Name="Frost Egg",  Cost=500000,   Pool={Yeti=60, IceWyrm=32, Glacier=8} },
	{ Key="Void",   Name="Void Egg",   Cost=5000000,  Pool={Shade=60, Reaper=32, VoidLord=8} },
	{ Key="Golden", Name="Golden Egg", Cost=50000000, Pool={GoldPup=70, KingMidas=28, Celestial=2} },
}

-------------------------------------------------------------------------------
-- REDEEM CODES  (code -> reward). Reward types: Coins, Gems, Boost
-------------------------------------------------------------------------------
GameConfig.Codes = {
	RELEASE  = { Coins = 5000 },
	ORBS     = { Gems = 15 },
	LAUNCH   = { Boost = { Mult = 2, Minutes = 30 } },
	CRAZY    = { Coins = 25000, Gems = 10 },
}

-------------------------------------------------------------------------------
-- DAILY REWARDS  (7-day streak, resets if a day is missed)
-------------------------------------------------------------------------------
GameConfig.DailyRewards = {
	{ Coins = 1000 },
	{ Coins = 3000 },
	{ Gems = 10 },
	{ Coins = 15000 },
	{ Boost = { Mult = 2, Minutes = 15 } },
	{ Coins = 75000 },
	{ Gems = 50, Boost = { Mult = 3, Minutes = 30 } },  -- day 7 jackpot
}

-------------------------------------------------------------------------------
-- BOOSTS  (timed coin multipliers; multiple can stack multiplicatively)
-------------------------------------------------------------------------------
GameConfig.Boosts = {
	MaxStacked = 5,
}

-------------------------------------------------------------------------------
-- MONETIZATION  (paste IDs from the Creator Dashboard; 0 = hidden/disabled)
-------------------------------------------------------------------------------
GameConfig.GamePasses = {
	DoubleCoins = { Id=0, Name="x2 Coins",       Desc="Permanently double coins from every sale." },
	AutoCollect = { Id=0, Name="Auto Collect",   Desc="Nearby orbs are collected automatically." },
	VIP         = { Id=0, Name="VIP",            Desc="+25% coins, golden trail, VIP tag." },
	BigBackpack = { Id=0, Name="+250 Backpack",  Desc="+250 carry capacity on top of upgrades." },
	TripleHatch = { Id=0, Name="Triple Hatch",   Desc="Hatch 3 eggs at once." },
	LuckyPass   = { Id=0, Name="Lucky",          Desc="+100% Luck (better golden orbs & hatches)." },
	ExtraSlots  = { Id=0, Name="+2 Pet Slots",   Desc="Equip 2 more pets." },
}

GameConfig.DevProducts = {
	Coins10k  = { Id=0, Coins=10000,   Name="10,000 Coins" },
	Coins100k = { Id=0, Coins=100000,  Name="100,000 Coins" },
	Coins1m   = { Id=0, Coins=1000000, Name="1,000,000 Coins" },
	Gems50    = { Id=0, Gems=50,        Name="50 Gems" },
	Gems250   = { Id=0, Gems=250,       Name="250 Gems" },
	Boost2x   = { Id=0, Boost={Mult=2, Minutes=60}, Name="x2 Coins (1 hour)" },
}

-- Perk values
GameConfig.Perks = {
	DoubleCoinsMult   = 2,
	VipMult           = 1.25,
	BigBackpackBonus  = 250,
	AutoCollectRange  = 24,
	LuckyPassBonus    = 1.0,   -- +100% luck
	ExtraSlotsBonus   = 2,
	TripleHatchCount  = 3,
}

return GameConfig

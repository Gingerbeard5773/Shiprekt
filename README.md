# Shiprekt Web

**[Play the browser remake](https://shiprekt-web-remake.vercel.app/)** · [Read the game code](web/game.js) · [Run the gameplay checks](web/check.cjs)

Shiprekt was one of the games I grew up playing. I wanted to see whether its buildable ships, boarding fights and destructible hulls could work as a standalone web game. This branch is a playable first step.

I rewrote the gameplay and rendering in JavaScript using Canvas 2D and Web Audio. The browser runs its own simulation without the King Arthur’s Gold engine. The original Shiprekt mod at revision `a3b292f` provided the gameplay reference, sprites, maps and sounds. The original mod files and contributor credits are preserved below.

## Try a match

You start on the blue Nexus with 10,000 gold. Five bots on each team build, repair and fight. Protect your Nexus and sink the red one. Open the pause menu to change the map or start with an equipped ship. Press Enter to skip preparation.

| Controls | Action |
| --- | --- |
| WASD, E | Walk, swim, climb aboard at an edge, or use a nearby helm or turret |
| B, R, left click | Buy a part, rotate it and place it. B returns the spare part. |
| Left / right click | Punch or break a block / fire your pistol |
| At the helm | W/S for thrust, A/D to turn, left click for machine guns and right click for cannons |
| F, Q | Launch a harpoon or return along its line, jump into the water |
| X, C | Arm a bomb, release couplings |
| M, mouse wheel | Show the map, zoom in or out |
| T, Y, H | Local chat, team commands, reactions |

Try typing `/attack` or `/defend` in team chat. To test boarding, swim to an exposed deck or use a harpoon. Break the floor below your character to fall back into the water.

## Run and review locally

Open [web/index.html](web/index.html) in a browser after downloading the branch. Keep `game.js` and `assets.js` beside it. There is no build step. Run `node web/check.cjs` from the repository root to check boarding, propeller damage, bomb chains and core destruction.

The main entry points in [web/game.js](web/game.js) are `tick` for the simulation, `propel` and `collide` for ship physics, `walkEnemy` for boarding, and `damage` and `resolveBlasts` for destruction. [web/assets.js](web/assets.js) contains the encoded game resources.

## What would turn this into an online game?

The current version runs a local match in each browser. Players opening the link have separate worlds. The next step is a shared match server that owns ship movement, construction, damage and scoring. Clients would send inputs, receive world updates and share a team chat.

Feedback on steering under load, boarding a moving ship and the behavior of detached modules would be especially useful. The physics, weapon heat and economy still differ from the KAG mod.

---

<h2 align = 'center'><br>Shiprekt</h2>
<h2 align = 'center'><img src="https://i.imgur.com/LxDgaCA.png">

<h2>Info</h2>
<p>
Shiprekt is a <a href="https://github.com/transhumandesign/kag-base">King Arthur's Gold</a> mod with a basis on naval combat.
</p>

Discord -
https://discord.gg/V29BBeba3C
<br>

<h2>Credits</h2>
<ul>
  <li><b>MM</b> - Creator</li>
  <li><b>Geti</b> - Creator</li>
  <li><b>Strathos</b> - Creator</li>
  <li><b>Chrispin</b> - Creator</li>
  <li><b>Gingerbeard</b> - Maintainer, Scripting</li>
  <li><b>GoldenGuy</b> - Scripting, Russian Translator</li>
  <li><b>Skinney</b> - Spriting</li>
  <li><b>fzzle</b> - Scripting</li>
  <li><b>Darkslayer</b> - Scripting</li>
  <li><b>Daskew</b> - Mapper</li>
  <li><b>Moz</b> - Portuguese Translator</li>
  <li><b>Space Luke</b> - Polish Translator</li>
  <li><b>Nova</b> - French Translator</li>
  <li><b>Gizmodious</b> - French Translator</li>
  <li><b>Sheepo</b> - Spanish Translator</li>
  <li><b>Vamist</b> - Scripting</li>
  <li><b>sinecura</b> - Spriting</li>
</ul>

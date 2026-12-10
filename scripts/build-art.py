"""Produce browser assets from the versioned masters and optionally a decoded video."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / "art" / "references"
OUT = ROOT / "public" / "assets"
POSE_SIZE = (504, 460)
GROUND = (208, 395)
BOSS_GROUND = (224, 395)
READY_SIZE = (322, 322)
READY_GROUND = (116, 312)
STRIKE_SOURCE = "guan-yu-strikes.png"
GRAPPLE_SOURCE = "guan-yu-grapples.png"
SOURCE_FPS = 12
ATLAS_TEXTURE_LIMIT = 4096
MOTION_ACTIONS = ("idle", "walk", "dash", "jump", "land", "hit", "down", "wake")
ATTACK_PHASES = ("startup", "active", "recover")
CONTACT_TICKS = {"jab": 6, "slash": 8, "rising": 10, "heavy": 13, "dashStrike": 7, "jumpChop": 6, "jumpSlash": 6, "cleave": 8}
ENEMY_ATTACKS = {"sword": ("sword", 28), "thrust": ("spear", 35), "aim": ("archer", 58), "smash": ("brute", 53)}
BOSS_CONTACT_TICKS = {
    "sabre": 29, "charge": 40, "turn-charge": 30, "signal": 35, "volley": 55, "leap": 47, "guard": 24,
}

# Shared seams follow the negative space between the silhouettes.
LEFT_SEAM = [(600, 0), (600, 724)]
MIDDLE_SEAM = [(1135, 0), (1135, 350), (1100, 376), (1100, 724)]
RIGHT_SEAM = [(1660, 0), (1660, 220), (1565, 339), (1565, 724)]
STRIKE_TILES = (
    ("jab", [(0, 0), *LEFT_SEAM, (0, 724)], (230, 693)),
    ("slash", [*LEFT_SEAM, *reversed(MIDDLE_SEAM)], (777, 693)),
    ("rising", [*MIDDLE_SEAM, *reversed(RIGHT_SEAM)], (1291, 693)),
    ("heavy", [*RIGHT_SEAM, (2172, 724), (2172, 0)], (1778, 693)),
)


def load(name):
    return Image.open(REF / name).convert("RGBA")


def webp(image, name, width, height):
    image.thumbnail((width, height), Image.Resampling.LANCZOS)
    image.save(OUT / (name + ".webp"), quality=89, method=6)


def strip_panel(sheet, index, count):
    stride = sheet.width / count
    item = sheet.crop((round(index * stride), 0, round((index + 1) * stride), sheet.height))
    return item.crop(item.getbbox())


def pieces(filename, names, width, height):
    sheet = load(filename)
    for index, name in enumerate(names):
        item = strip_panel(sheet, index, len(names))
        webp(ImageOps.mirror(item) if name == "archer" else item, name, width, height)


def motion_reference(master):
    portrait = master.copy()
    portrait.thumbnail((484, 484), Image.Resampling.LANCZOS)
    plate = Image.new("RGB", (640, 640), (65, 182, 201))
    plate.paste(portrait, ((640 - portrait.width) // 2, 546 - portrait.height), portrait)
    plate.save(REF / "guan-yu-motion-input.jpg", quality=88, optimize=True)


def scale_guide():
    roles = (
        ("guan-yu", "Guan Yu", 194, 0.36, 0.969),
        ("sword", "Sword Soldier", 167, 0.54, 0.993),
        ("spear", "Spearman", 193, 0.52, 0.993),
        ("archer", "Archer", 169, 0.51, 0.993),
        ("brute", "Brute", 199, 0.62, 0.993),
        ("boss", "Yu Jin", 214, 0.60, 0.993),
    )
    board = Image.new("RGBA", (1430, 345), "#202a2c")
    draw = ImageDraw.Draw(board)
    regular = ImageFont.load_default(size=15)
    title = ImageFont.load_default(size=22)
    ground = 278
    draw.text((25, 17), "Red Cliffs Ablaze - reference scale and ground origins", font=title, fill="#f1dfbe")
    draw.line((25, ground, 1405, ground), fill="#bf965b", width=1)
    for index, (key, name, height, pivot, foot) in enumerate(roles):
        image = Image.open(OUT / (key + ".webp")).convert("RGBA")
        width = round(image.width * height / image.height)
        image = image.resize((width, height), Image.Resampling.LANCZOS)
        x = 115 + index * 231
        board.alpha_composite(image, (round(x - pivot * width), round(ground - height * foot)))
        draw.line((x, ground - 5, x, ground + 8), fill="#f5c986", width=1)
        draw.text((x, ground + 16), name, anchor="mt", font=regular, fill="#f1dfbe")
        draw.text((x, ground + 35), f"{height} px", anchor="mt", font=regular, fill="#b9b7a8")
        if index == 0:
            line_y = ground - 152
            draw.line((x, line_y, x + 124, line_y), fill="#e59d58", width=1)
            draw.line((x + 124, line_y - 5, x + 124, line_y + 7), fill="#e59d58", width=1)
    board.convert("RGB").save(REF / "scale-guide.png", optimize=True)


def deform(image, phase, walking):
    """Warp the textured ready pose on a grid with independently moving boot anchors."""
    width, height = image.size
    cells = []
    step = 22
    stride = math.sin(phase)
    for y in range(0, height, step):
        for x in range(0, width, step):
            right, bottom = min(x + step, width), min(y + step, height)
            quad = []
            for px, py in ((x, y), (x, bottom), (right, bottom), (right, y)):
                leg = max(0, (py / height - 0.61) / 0.39)
                side = -1 if px < width * 0.35 else 1
                chest = math.sin(math.pi * min(py / height, 0.66) / 0.66)
                stride_x = 17 * stride * side * leg if walking else 0
                lift = 13 * max(0, stride * side) * leg if walking else 0
                breathe = (2.6 if walking else 1.8) * math.cos(phase * (2 if walking else 1)) * chest
                quad.extend((px - stride_x, py + lift + breathe))
            cells.append(((x, y, right, bottom), tuple(quad)))
    return image.transform(image.size, Image.Transform.MESH, cells, Image.Resampling.BICUBIC)


def anchored(image, ground, scale=1.0, anchor=GROUND):
    pose = Image.new("RGBA", POSE_SIZE)
    if scale != 1:
        size = tuple(round(length * scale) for length in image.size)
        image = image.resize(size, Image.Resampling.LANCZOS)
    offset = tuple(target - round(point * scale) for target, point in zip(anchor, ground))
    bounds = image.getbbox()
    if bounds is None or any(
        low + shift < 0 or high + shift > extent
        for low, high, shift, extent in zip(bounds[:2], bounds[2:], offset, POSE_SIZE)
    ):
        raise ValueError("The aligned pose clips outside the atlas frame.")
    pose.alpha_composite(image, offset)
    return pose


def strike_contacts():
    sheet = load(STRIKE_SOURCE)
    if sheet.size != (2172, 724):
        raise ValueError("The strike contact seams and anchors require the versioned 2172 × 724 pose sheet.")

    # The source alpha retains faint white scenery. Lift the matte without
    # keying away the opaque steel highlights or the pale fabric edges.
    alpha = sheet.getchannel("A").point(lambda value: min(255, max(0, (value - 209) * 9)))
    for action, points, ground in STRIKE_TILES:
        matte = Image.new("L", sheet.size)
        ImageDraw.Draw(matte).polygon(points, fill=255)
        cutout = sheet.copy()
        cutout.putalpha(ImageChops.multiply(alpha, matte))
        left, top, right, bottom = cutout.getbbox()
        pose = anchored(cutout.crop((left, top, right, bottom)), (ground[0] - left, ground[1] - top), 0.56)
        yield (action + "-contact", pose, 0)


def grapple_poses():
    sheet = load(GRAPPLE_SOURCE)
    if sheet.size != (1774, 887):
        raise ValueError("The grip coordinates require the versioned 1774 × 887 pose sheet.")
    scale = 0.425
    samples = (
        ("grapple-hold", (104, 0, 790, 887), (418, 882), (741, 372)),
        ("throw-release", (945, 0, 1725, 887), (1243, 882), (1618, 348)),
    )
    for name, box, ground, hand in samples:
        cutout = sheet.crop(box)
        cutout.putalpha(cutout.getchannel("A").point(lambda value: max(0, round((value - 51) * 1.25))))
        pose = anchored(cutout, (ground[0] - box[0], ground[1] - box[1]), scale)
        point = {"x": round((hand[0] - ground[0]) * scale), "y": round((hand[1] - ground[1]) * scale)}
        yield (name, pose, 0), point


def warp_pose(image, source_point):
    cells = []
    for y in range(0, image.height, 10):
        bottom = min(y + 10, image.height)
        for x in range(0, image.width, 10):
            right = min(x + 10, image.width)
            corners = [(x, y), (x, bottom), (right, bottom), (right, y)]
            quad = [value for point in corners for value in source_point(*point)]
            cells.append(((x, y, right, bottom), quad))
    return image.transform(image.size, Image.Transform.MESH, cells, Image.Resampling.BICUBIC)


def idle_guard(ready, rig, lift, angle):
    """Keep the guandao and both grips on one rigid transform through the breath."""
    x0, y0 = rig["shaft"][0]
    x1, y1 = rig["shaft"][1]
    pivot_x, pivot_y = rig["pivot"]
    neck_x, neck_y = rig["neck"]
    cosine = math.cos(math.radians(angle))
    sine = math.sin(math.radians(angle))

    def source(x, y):
        # Fade from rigid motion around the shaft, grip and blade into the shoulders.
        distance = abs(y - y0 - (min(x, x1) - x0) * (y1 - y0) / (x1 - x0))
        shaft = max(0, min(1, (42 - distance) / 20))
        blade = min(max(0, min(1, (x - 303) / 20)), max(0, min(1, (253 - y) / 18)))
        palm = max(0, min(1, (28 - min(math.dist((x, y), grip) for grip in rig["grip"])) / 10))
        weapon = max(shaft, blade, palm)
        u, v = x - pivot_x, y - pivot_y + lift * 0.66
        wx = pivot_x + cosine * u - sine * v
        wy = pivot_y + sine * u + cosine * v
        chest = max(0, min(1, (352 - y) / (352 - neck_y)))
        neck = max(0, 1 - abs(x - neck_x) / 110)
        bx = x + lift * 0.33 * chest * neck
        by = y + lift * chest
        return bx + weapon * (wx - bx), by + weapon * (wy - by)

    return warp_pose(ready, source)


def articulate_grapple(ready, rig):
    poses = {}
    grips = {}
    for frame, point in grapple_poses():
        name, pose, _ = frame
        poses[name] = pose
        grips[name] = point

    release = poses["throw-release"]
    weapon_rig = rig["weapon"]
    blade = Image.new("L", POSE_SIZE)
    blade_draw = ImageDraw.Draw(blade)
    blade_draw.polygon(weapon_rig["outline"], fill=255)
    blade_draw.rectangle((0, weapon_rig["blade_bottom"], POSE_SIZE[0], POSE_SIZE[1]), fill=0)
    shaft = Image.new("L", POSE_SIZE)
    shaft_draw = ImageDraw.Draw(shaft)
    left, top, right, bottom = weapon_rig["shaft_sample"]
    cap = weapon_rig["butt_cap"]
    shaft_draw.rectangle((left, top, right - 1, cap[1]), fill=255)
    shaft_draw.rectangle(cap, fill=255)
    mask = ImageChops.lighter(blade, shaft).filter(ImageFilter.GaussianBlur(0.65))
    hand_mask = Image.new("L", POSE_SIZE)
    ImageDraw.Draw(hand_mask).polygon(weapon_rig["preserve_hand"], fill=255)
    hand_mask = hand_mask.filter(ImageFilter.GaussianBlur(0.7))
    hand = masked(release, hand_mask)
    pole = Image.new("RGBA", POSE_SIZE)
    wood = release.crop((left, top, right, bottom))
    pole.alpha_composite(wood.resize((wood.width, cap[1] - top + 1), Image.Resampling.BICUBIC), (left, top))
    pole.alpha_composite(masked(release, blade.filter(ImageFilter.GaussianBlur(0.65))))
    pole.alpha_composite(release.crop(cap), cap[:2])
    unarmed = masked(release, ImageOps.invert(mask))
    # Restore the narrow strip of robe and bracer exposed when the upright pole pivots.
    top, bottom, dx = weapon_rig["repair_band"]
    repair_area = Image.new("L", POSE_SIZE)
    ImageDraw.Draw(repair_area).rectangle((0, top, POSE_SIZE[0], bottom), fill=255)
    patch = release.transform(POSE_SIZE, Image.Transform.AFFINE, (1, 0, dx, 0, 1, 0))
    unarmed.alpha_composite(masked(patch, ImageChops.multiply(mask, repair_area)))
    pivot = weapon_rig["pivot"]

    for name, key in rig["poses"].items():
        origin = key["from"]
        if origin == "ready":
            poses[name] = idle_guard(ready, rig["idle"], *key["breath"])
            continue
        arm = rig["arm"][origin]
        dx, dy = key["hand"]
        span = arm["hand"][0] - arm["shoulder"] + dx - 15
        drop = key.get("weapon_drop", 0)

        def source(x, y):
            reach = min(1, max(0, (x - arm["shoulder"]) / span))
            sleeve = min(1, max(0, (278 - y) / 52))
            weight = reach * sleeve
            rear_sleeve = min(1, max(0, (178 - x) / 18))
            rear_band = min(1, max(0, (y - 169) / 40), max(0, (289 - y) / 38))
            return x - dx * weight, y - dy * weight - drop * rear_sleeve * rear_band

        tilted = key.get("weapon_turn")
        base = poses["grapple-hold"] if origin == "hold" else release
        if tilted is not None:
            base = unarmed
        pose = warp_pose(base, source)
        if tilted is not None:
            socket = (pivot[0], pivot[1] + drop)
            pose.alpha_composite(turn_joint(pole, pivot, socket, math.radians(tilted)))
            pose.alpha_composite(hand, (0, drop))
        poses[name] = pose
        grips[name] = {"x": arm["hand"][0] + dx - GROUND[0], "y": arm["hand"][1] + dy - GROUND[1]}

    return [(name, pose, 0) for name, pose in poses.items()], grips


def pack(atlas_name, frames, meta, anchor=GROUND):
    width, height = frames[0][1].size
    max_columns = ATLAS_TEXTURE_LIMIT // width
    max_rows = ATLAS_TEXTURE_LIMIT // height
    pages = math.ceil(len(frames) / (max_columns * max_rows))
    page_size = math.ceil(len(frames) / pages)
    pivot = {"x": anchor[0] / width, "y": anchor[1] / height}
    metadata = {}
    textures = []
    for page, offset in enumerate(range(0, len(frames), page_size), start=1):
        batch = frames[offset:offset + page_size]
        square_columns = math.ceil(math.sqrt(len(batch) * height / width))
        columns = max(math.ceil(len(batch) / max_rows), min(max_columns, square_columns))
        texture = Image.new("RGBA", (width * columns, math.ceil(len(batch) / columns) * height))
        entries = []
        for index, (name, pose, duration) in enumerate(batch):
            x, y = index % columns * width, index // columns * height
            texture.paste(pose, (x, y))
            entries.append({
                "filename": name,
                "frame": {"x": x, "y": y, "w": width, "h": height},
                "rotated": False,
                "trimmed": False,
                "sourceSize": {"w": width, "h": height},
                "pivot": pivot,
            })
            metadata[name] = {"pivot": pivot, "duration": duration}
        filename = f"{atlas_name}.webp" if page == 1 else f"{atlas_name}-{page}.webp"
        texture.save(OUT / filename, quality=91, method=6)
        textures.append({"image": filename, "size": {"w": texture.width, "h": texture.height}, "frames": entries})
    (OUT / f"{atlas_name}.json").write_text(json.dumps({
        "textures": textures,
        "frames": metadata,
        "meta": meta,
    }, indent=2) + "\n")
    generated = {texture["image"] for texture in textures}
    for path in OUT.glob(f"{atlas_name}-*.webp"):
        if path.stem.removeprefix(f"{atlas_name}-").isdecimal() and path.name not in generated:
            path.unlink()


def reviewed_frames(manifest_path, data, ffmpeg):
    """Place chosen cutouts on the same anchor using one scale for the whole shot."""
    action = data["action"]
    scale = float(data["scale"])
    if scale <= 0:
        raise ValueError("The shot scale must be positive.")
    items = data["frames"]
    with tempfile.TemporaryDirectory() as scratch:
        if "video" in data:
            clip = manifest_path.parent / data["video"]
            expected_hash = data["source"].get("sha256")
            if expected_hash and hashlib.sha256(clip.read_bytes()).hexdigest() != expected_hash:
                raise ValueError("The archived source clip does not match the reviewed SHA-256.")
            samples = [item["sample"] for item in items]
            if not samples or any(type(sample) is not int or sample < 0 for sample in samples):
                raise ValueError("Video samples must be nonnegative integer frame indices.")
            sample_fps = int(data["source"].get("sampleFps", SOURCE_FPS))
            unique_samples = sorted(set(samples))
            decoded = sample_video(clip, Path(scratch), ffmpeg, unique_samples, sample_fps)
            if len(decoded) != len(unique_samples):
                raise ValueError("One or more selected samples are missing from the archived clip.")
            paths_by_sample = dict(zip(unique_samples, decoded, strict=True))
            paths = [paths_by_sample[sample] for sample in samples]
        else:
            paths = [manifest_path.parent / item["file"] for item in items]

        for index, (item, path) in enumerate(zip(items, paths, strict=True)):
            with Image.open(path) as image:
                source = key_cyan(image) if "video" in data else image.convert("RGBA")
            name = f"{action}-{index}" if action in MOTION_ACTIONS else attack_pose_name(action, index)
            duration = int(item["duration_ms"]) if action in MOTION_ACTIONS else 0
            if action in MOTION_ACTIONS and duration <= 0:
                raise ValueError("Each motion frame needs a positive duration_ms.")
            yield name, anchored(source, item["ground"], scale), duration


def attack_pose_name(action, index):
    prefix = {
        "sword": "sword-swing", "thrust": "spear-thrust", "aim": "archer-aim", "smash": "brute-smash",
    }.get(action, f"yu-jin-{action}" if action in BOSS_CONTACT_TICKS else action + "-video")
    return f"{prefix}-{index}"


def attack_clip(data):
    """Record each pose against the phase clock that controls its action."""
    action = data["action"]
    if action not in CONTACT_TICKS and action not in ENEMY_ATTACKS and action not in BOSS_CONTACT_TICKS:
        raise ValueError(f"Unsupported attack animation: {action}")
    phases = {phase: [] for phase in ATTACK_PHASES}
    order = []
    for index, row in enumerate(data["frames"]):
        phase, tick = row["phase"], row["tick"]
        if phase not in phases or type(tick) is not int or tick < 0:
            raise ValueError("Each attack pose needs a phase and a nonnegative integer tick.")
        order.append((ATTACK_PHASES.index(phase), tick))
        phases[phase].append({"tick": tick, "frame": attack_pose_name(action, index)})
    if order != sorted(set(order)) or any(not rows or rows[0]["tick"] != 0 for rows in phases.values()):
        raise ValueError("Attack poses must advance in phase order, with a pose at tick zero in every phase.")
    if "contact_y" in data:
        contact = next(row for row in data["frames"] if row["phase"] == "active")
        phases["contactHeight"] = round((contact["ground"][1] - data["contact_y"]) * data["scale"])
    if "contacts" in data:
        active = {row["tick"]: row for row in data["frames"] if row["phase"] == "active"}
        contacts = data["contacts"]
        ticks = [row["tick"] for row in contacts]
        if ticks != sorted(set(ticks)) or not ticks or ticks[0] != 0 or any(tick not in active for tick in ticks):
            raise ValueError("Each contact height needs a matching active pose in phase order.")
        phases["contacts"] = [
            {"tick": row["tick"], "height": round((active[row["tick"]]["ground"][1] - row["y"]) * data["scale"])}
            for row in contacts
        ]
    if "active_loop_ticks" in data:
        cycle = data["active_loop_ticks"]
        if type(cycle) is not int or cycle <= phases["active"][-1]["tick"]:
            raise ValueError("The stride loop must include every active frame.")
        phases["activeLoopTicks"] = cycle
    if "release_tip" in data:
        contact = next(row for row in data["frames"] if row["phase"] == "active")
        ground_x, ground_y = contact["ground"]
        tip_x, tip_y = data["release_tip"]
        phases["releasePoint"] = {"x": round((ground_x - tip_x) * data["scale"]),
                                  "y": round((ground_y - tip_y) * data["scale"])}
    return phases


def masked(sprite, mask):
    layer = sprite.copy()
    layer.putalpha(ImageChops.multiply(sprite.getchannel("A"), mask))
    return layer


def turn_joint(layer, joint, destination, radians, projection=1):
    """Rotate the painted texture around a joint and place it at the next joint position."""
    cx, cy = joint
    tx, ty = destination
    cos = math.cos(radians) / projection
    sin = math.sin(radians) / projection
    return layer.transform(layer.size, Image.Transform.AFFINE, (
        cos, -sin, cx - cos * tx + sin * ty,
        sin, cos, cy - sin * tx - cos * ty,
    ), Image.Resampling.BICUBIC)


def off_joint(point, joint, radians, projection=1):
    dx, dy = point[0] - joint[0], point[1] - joint[1]
    cos, sin = math.cos(radians), math.sin(radians)
    return (joint[0] + projection * (cos * dx + sin * dy),
            joint[1] + projection * (cos * dy - sin * dx))


def bend_at_belt(layer, shoulder_y, belt_y, lean, dip):
    """Move the shoulders and blend back to the original silhouette at the belt."""
    width, height = layer.size
    high = shoulder_y + dip
    mesh = [
        ((0, 0, width, high), (-lean, -dip, -lean, shoulder_y, width - lean, shoulder_y, width - lean, -dip)),
        ((0, high, width, belt_y), (-lean, shoulder_y, 0, belt_y, width, belt_y, width - lean, shoulder_y)),
        ((0, belt_y, width, height), (0, belt_y, 0, height, width, height, width, belt_y)),
    ]
    return layer.transform(layer.size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)


def checked_roster(data):
    path = REF / "wei-roster.png"
    if hashlib.sha256(path.read_bytes()).hexdigest() != data["source"]["sha256"]:
        raise ValueError("The rig requires the measured roster master.")
    return load(path.name)


def sword_rig(data):
    """Articulate the existing Sword Soldier's sleeve, elbow and sabre on its painted body."""
    source = strip_panel(checked_roster(data), 0, 4)
    source.thumbnail((470, 550), Image.Resampling.LANCZOS)
    plate = Image.new("RGBA", (960, 960))
    plate.alpha_composite(source, ((plate.width - source.width) // 2, 770 - source.height))

    arm_mask = Image.new("L", plate.size)
    ImageDraw.Draw(arm_mask).polygon(data["arm_outline"], fill=255)
    arm_mask = arm_mask.filter(ImageFilter.GaussianBlur(1.5))
    shoulder, elbow = data["shoulder"], data["elbow"]
    upper_mask = Image.new("L", plate.size)
    ImageDraw.Draw(upper_mask).rectangle((0, 0, plate.width, elbow[1] + 10), fill=255)
    lower_mask = Image.new("L", plate.size)
    ImageDraw.Draw(lower_mask).rectangle((0, elbow[1] - 10, plate.width, plate.height), fill=255)
    arm = masked(plate, arm_mask)
    upper = masked(arm, upper_mask.filter(ImageFilter.GaussianBlur(3)))
    lower = masked(arm, lower_mask.filter(ImageFilter.GaussianBlur(3)))
    body = masked(plate, ImageOps.invert(arm_mask))

    for index, frame in enumerate(data["frames"]):
        shoulder_angle, elbow_angle = map(math.radians, (frame["shoulder_angle"], frame["elbow_angle"]))
        lean = frame["lean"]
        projection = frame.get("projection", 1)
        if shoulder_angle or elbow_angle or lean or projection != 1:
            # Bend above the belt while keeping the legs and ground origin planted.
            bands = ((0, 393, lean, lean), (393, 612, lean, 0), (612, 960, 0, 0))
            mesh = [
                ((0, top, 960, bottom), (-start, top, -end, bottom, 960 - end, bottom, 960 - start, top))
                for top, bottom, start, end in bands
            ]
            pose = body.transform(plate.size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)
            sx, sy = shoulder
            shoulder_at = (sx + lean * (612 - sy) / (612 - 393), sy)
            ex, ey = elbow[0] - sx, elbow[1] - sy
            cos, sin = math.cos(shoulder_angle), math.sin(shoulder_angle)
            elbow_at = (shoulder_at[0] + cos * ex + sin * ey, sy - sin * ex + cos * ey)
            pose.alpha_composite(turn_joint(lower, elbow, elbow_at, shoulder_angle + elbow_angle, projection))
            pose.alpha_composite(turn_joint(upper, shoulder, shoulder_at, shoulder_angle))
        else:
            pose = plate
        yield attack_pose_name("sword", index), anchored(pose, frame["ground"], data["scale"]), 0


def archer_rig(data):
    """Animate the painted archer's arms and bow, then redraw the string over the original textures."""
    sprite = ImageOps.mirror(strip_panel(checked_roster(data), 2, 4))
    sprite.thumbnail((470, 550), Image.Resampling.LANCZOS)
    offset = (150, 90)
    plate_size = (760, 780)

    def pad(layer):
        plate = Image.new("RGBA", plate_size)
        plate.alpha_composite(layer, offset)
        return plate

    def layer(source, points):
        mask = Image.new("L", sprite.size)
        ImageDraw.Draw(mask).polygon(points, fill=255)
        return masked(source, mask.filter(ImageFilter.GaussianBlur(1.3)))

    def point(value):
        return value[0] + offset[0], value[1] + offset[1]

    body = sprite.copy()
    for patch in data["repairs"]:
        dx, dy = patch["sample_offset"]
        sample = sprite.transform(sprite.size, Image.Transform.AFFINE, (1, 0, dx, 0, 1, dy))
        body.alpha_composite(layer(sample, patch["outline"]))
    body = pad(layer(body, data["body"]))
    support = pad(layer(sprite, data["support_arm"]))
    drawing = pad(layer(sprite, data["drawing_arm"]))
    bow = pad(layer(sprite, data["bow"]))
    support_joint, draw_joint = (point(data[name]) for name in ("support_joint", "draw_joint"))
    grip, nock = (point(data[name]) for name in ("grip", "nock"))
    bow_ends = [point(end) for end in data["bow_ends"]]

    def pose(frame):
        if frame.get("full_draw"):
            return pad(sprite)
        arm_angle, bow_angle, draw_angle = map(math.radians, (frame["arm"], frame["bow"], frame["draw"]))
        grip_at = off_joint(grip, support_joint, arm_angle)
        projection = frame.get("reach", 1)
        nock_at = off_joint(nock, draw_joint, draw_angle, projection)
        ends = [(x + grip_at[0] - grip[0], y + grip_at[1] - grip[1])
                for x, y in (off_joint(end, grip, bow_angle) for end in bow_ends)]
        result = body.copy()
        result.alpha_composite(turn_joint(bow, grip, grip_at, bow_angle))
        lines = ImageDraw.Draw(result)
        string = [ends[0], nock_at, ends[1]] if frame.get("nocked") else ends
        lines.line(string, fill=(151, 133, 105, 232), width=2)
        if frame.get("nocked"):
            vx, vy = grip_at[0] - nock_at[0], grip_at[1] - nock_at[1]
            length = math.hypot(vx, vy)
            ux, uy = vx / length, vy / length
            tip = grip_at[0] + ux * 28, grip_at[1] + uy * 28
            lines.line((nock_at, tip), fill=(160, 128, 93, 255), width=3)
            lines.polygon((tip, (tip[0] - ux * 18 - uy * 5, tip[1] - uy * 18 + ux * 5),
                           (tip[0] - ux * 18 + uy * 5, tip[1] - uy * 18 - ux * 5)),
                          fill=(182, 189, 179, 255))
        result.alpha_composite(turn_joint(support, support_joint, support_joint, arm_angle))
        result.alpha_composite(turn_joint(drawing, draw_joint, draw_joint, draw_angle, projection))
        return result

    yield "archer-ready", anchored(pose(data["ready"]), data["ready"]["ground"], data["scale"]), 0
    for index, frame in enumerate(data["frames"]):
        yield attack_pose_name("aim", index), anchored(pose(frame), frame["ground"], data["scale"]), 0


def brute_rig(data):
    """Move the plated torso and jointed mace arm over a planted lower body."""
    sprite = strip_panel(checked_roster(data), 3, 4)
    sprite.thumbnail((470, 550), Image.Resampling.LANCZOS)
    offset_x, offset_y = (250, 130)
    width, height = (920, 850)

    def pad(layer):
        plate = Image.new("RGBA", (width, height))
        plate.alpha_composite(layer, (offset_x, offset_y))
        return plate

    def cut(outline):
        mask = Image.new("L", sprite.size)
        ImageDraw.Draw(mask).polygon(outline, fill=255)
        return pad(masked(sprite, mask.filter(ImageFilter.GaussianBlur(1.5))))

    def point(key):
        x, y = data[key]
        return x + offset_x, y + offset_y

    body, sleeve, forearm, mace = [cut(data[key]) for key in ("body", "sleeve", "forearm", "mace")]
    shoulder, elbow, grip = (point(key) for key in ("shoulder", "elbow", "grip"))
    belt = offset_y + data["belt_y"]
    rest = pad(sprite)
    for index, frame in enumerate(data["frames"]):
        if frame.get("ready"):
            pose = rest
        else:
            arm, bend, swing = map(math.radians, (frame["arm"], frame["bend"], frame["swing"]))
            lean, dip = frame["lean"], frame["dip"]
            sx, sy = shoulder
            shoulder_at = (sx + lean, sy + dip)
            pose = bend_at_belt(body, sy, belt, lean, dip)
            elbow_x, elbow_y = off_joint(elbow, shoulder, arm)
            elbow_at = (elbow_x + lean, elbow_y + dip)
            grip_x, grip_y = off_joint(grip, elbow, arm + bend)
            grip_at = (grip_x + elbow_at[0] - elbow[0], grip_y + elbow_at[1] - elbow[1])
            pose.alpha_composite(turn_joint(sleeve, shoulder, shoulder_at, arm))
            pose.alpha_composite(turn_joint(mace, grip, grip_at, swing))
            pose.alpha_composite(turn_joint(forearm, elbow, elbow_at, arm + bend))
        yield attack_pose_name("smash", index), anchored(pose, frame["ground"], data["scale"]), 0


def boss_rig(data):
    """Articulate Yu Jin's painted costume, weapons and signal pennant."""
    path = REF / "yu-jin-master.png"
    if hashlib.sha256(path.read_bytes()).hexdigest() != data["source"]["sha256"]:
        raise ValueError("Yu Jin's rig requires the measured armor reference.")
    sprite = load(path.name)
    sprite.thumbnail((650, 750), Image.Resampling.LANCZOS)
    offset_x, offset_y = (330, 170)
    width, height = (1340, 1000)

    def pad(layer):
        plate = Image.new("RGBA", (width, height))
        plate.alpha_composite(layer, (offset_x, offset_y))
        return plate

    def cut(key):
        mask = Image.new("L", sprite.size)
        ImageDraw.Draw(mask).polygon(data[key], fill=255)
        return pad(masked(sprite, mask.filter(ImageFilter.GaussianBlur(1.8))))

    def point(key):
        x, y = data[key]
        return x + offset_x, y + offset_y

    body, sleeve, forearm, blade, front_boot, rear_boot = [
        cut(key) for key in ("body", "sleeve", "forearm", "blade", "front_boot", "rear_boot")
    ]
    shoulder, elbow, grip = (point(key) for key in ("shoulder", "elbow", "grip"))
    belt = offset_y + data["belt_y"]
    knee = offset_y + data["knee_y"]
    boot_height = data["ground"][1] - knee
    rest = pad(sprite)

    def pennant():
        layer = Image.new("RGBA", (176, 315))
        draw = ImageDraw.Draw(layer)
        draw.rounded_rectangle((159, 14, 170, 311), radius=4, fill="#372721")
        draw.line((162, 21, 162, 308), fill="#b18057", width=3)
        draw.ellipse((158, 7, 172, 23), fill="#c69855", outline="#58412b", width=2)

        outline = [(162, 24), (115, 28), (68, 22), (8, 35), (42, 64), (7, 95),
                   (60, 90), (114, 97), (162, 91)]
        mask = Image.new("L", layer.size)
        ImageDraw.Draw(mask).polygon(outline, fill=255)
        cloth = sprite.crop((199, 469, 234, 511)).convert("RGB").resize(layer.size, Image.Resampling.BICUBIC)
        cloth = Image.blend(cloth, Image.new("RGB", layer.size, "#a23624"), 0.63).convert("RGBA")
        cloth.putalpha(mask.filter(ImageFilter.GaussianBlur(1.1)))
        layer.alpha_composite(cloth)
        draw = ImageDraw.Draw(layer)
        draw.line([*outline, outline[0]], fill="#d8a361", width=3)
        draw.line((132, 29, 118, 93), fill="#9d5342", width=3)
        draw.line((89, 26, 74, 89), fill="#d89267", width=2)
        draw.line([(101, 46), (87, 61), (102, 75), (116, 60), (101, 46)], fill="#e7bd71", width=3)
        draw.line((155, 33, 170, 33), fill="#b29169", width=4)
        draw.line((155, 84, 170, 84), fill="#b29169", width=4)
        plate = Image.new("RGBA", (width, height))
        plate.alpha_composite(layer, (grip[0] - 164, grip[1] - 225))
        return plate

    standard = pennant()
    lowered_blade = turn_joint(blade, grip, (offset_x + 453, belt), math.radians(153))

    def stride(layer, step):
        x, lift = step
        reach = boot_height - lift
        sx, sy = x / reach, boot_height / reach
        return layer.transform(layer.size, Image.Transform.AFFINE,
                               (1, -sx, knee * sx, 0, sy, knee * (1 - sy)), Image.Resampling.BICUBIC)

    def pose(frame):
        if frame.get("ready"):
            return rest
        arm, bend, swing = map(math.radians, (frame["arm"], frame["bend"], frame["swing"]))
        lean, dip = frame["lean"], frame["dip"]
        sx, sy = shoulder
        image = stride(rear_boot, frame.get("rear", (0, 0)))
        image.alpha_composite(stride(front_boot, frame.get("front", (0, 0))))
        flag = frame.get("flag")
        if flag is not None:
            image.alpha_composite(lowered_blade)
        image.alpha_composite(bend_at_belt(body, sy, belt, lean, dip))
        ex, ey = off_joint(elbow, shoulder, arm)
        hand_x, hand_y = off_joint(grip, elbow, arm + bend)
        elbow_at = (ex + lean, ey + dip)
        grip_at = (hand_x + elbow_at[0] - elbow[0], hand_y + elbow_at[1] - elbow[1])
        image.alpha_composite(turn_joint(sleeve, shoulder, (sx + lean, sy + dip), arm))
        if flag is None and "dropped_blade" not in frame:
            image.alpha_composite(turn_joint(blade, grip, grip_at, swing))
        elif flag is not None:
            image.alpha_composite(turn_joint(standard, grip, grip_at, math.radians(flag)))
        image.alpha_composite(turn_joint(forearm, elbow, elbow_at, arm + bend))
        if "fall" in frame:
            angle, recoil, projection = frame["fall"]
            ground_x, ground_y = data["ground"]
            tilted = turn_joint(image, (ground_x, belt), (ground_x + recoil, belt), math.radians(angle))
            bounds = tilted.getbbox()
            silhouette = tilted.crop(bounds)
            if projection != 1:
                silhouette = silhouette.resize((silhouette.width, round(silhouette.height * projection)),
                                               Image.Resampling.BICUBIC)
            image = Image.new("RGBA", tilted.size)
            image.alpha_composite(silhouette, (bounds[0], ground_y + 4 - silhouette.height))
        if "dropped_blade" in frame:
            x, y, angle = frame["dropped_blade"]
            image.alpha_composite(turn_joint(blade, grip, (x, y), math.radians(angle)))
        return image

    def baked(name, frame):
        try:
            return name, anchored(pose(frame), data["ground"], data["scale"], BOSS_GROUND), 0
        except ValueError as error:
            raise ValueError(f"{name}: {error}") from error

    for action, clip in data["clips"].items():
        for index, frame in enumerate(clip["frames"]):
            yield baked(attack_pose_name(action, index), frame)
    yield baked("yu-jin-turn", data["turn_pose"])
    for name, frame in data.get("reaction_poses", {}).items():
        yield baked(f"yu-jin-{name}", frame)


def pack_boss(data):
    clips = {}
    for action, settings in data["clips"].items():
        frames = [{"ground": data["ground"], **frame} for frame in settings["frames"]]
        clips[action] = attack_clip({**settings, "frames": frames, "action": action, "scale": data["scale"]})
    charge = clips["charge"]
    clips["turn-charge"] = {**charge, "startup": [{"tick": 0, "frame": "yu-jin-turn"}, *charge["startup"][1:]]}
    reactions = {}
    reaction_poses = data.get("reaction_poses", {})
    for state, poses in data.get("reactions", {}).items():
        ticks = [tick for tick, _ in poses]
        if not ticks or ticks[0] != 0 or ticks != sorted(set(ticks)):
            raise ValueError(f"Yu Jin's {state} poses must start at tick zero and advance in order.")
        if any(name not in reaction_poses for _, name in poses):
            raise ValueError(f"Yu Jin's {state} clip names a missing pose.")
        reactions[state] = [{"tick": tick, "frame": f"yu-jin-{name}"} for tick, name in poses]
    pack("boss-motion", list(boss_rig(data)), {
        "referenceHeight": data["reference_height"],
        "markers": BOSS_CONTACT_TICKS,
        "attackClips": clips,
        "reactionClips": reactions,
        "source": {motion: data["source"] for motion in (*clips, *reactions)},
    }, BOSS_GROUND)


def enemy_reactions(fighter, source, frames):
    """Apply a shared gait and fall sequence to each approved, measured ready pose."""
    settings = json.loads((REF / "regular-enemy-reactions.json").read_text())
    profile = settings["roles"][fighter]
    ready = next((frame for name, frame, _ in frames if name == profile["ready"]), None)
    if source["sha256"] != profile["sha256"] or ready is None:
        return {}

    masks = {}
    for side in ("front", "rear"):
        mask = Image.new("L", POSE_SIZE)
        ImageDraw.Draw(mask).polygon(profile[side]["outline"], fill=255)
        masks[side] = mask.filter(ImageFilter.GaussianBlur(0.8))

    body = masked(ready, ImageOps.invert(ImageChops.lighter(masks["front"], masks["rear"])))
    legs = {side: masked(ready, mask) for side, mask in masks.items()}
    floor = ready.getbbox()[3]
    hip = profile["hip"]
    collar = profile.get("collar")
    names = {"ready": profile["ready"]}
    collars = {}
    clips = {}

    for state, sequence in settings["clips"].items():
        if collar is None and state in ("grabbed", "pummel", "thrown"):
            continue
        if state == "walk":
            sequence = [(round(tick * profile["walk_ticks"] / 18), name) for tick, name in sequence]
        clips[state] = sequence
    needed = {name for sequence in clips.values() for _, name in sequence}

    for name, key in settings["poses"].items():
        if name not in needed:
            continue
        pose = body.copy()
        for side, leg in legs.items():
            step, lift = key.get(side, (0, 0))
            if name.startswith("step-"):
                step *= profile["stride"]
                lift *= profile["stride"]
            knee = profile[side]["knee"]
            span = floor - knee
            slope = step / (span - lift)
            stretch = span / (span - lift)
            shifted = leg.transform(POSE_SIZE, Image.Transform.AFFINE,
                                    (1, -slope, knee * slope, 0, stretch, knee * (1 - stretch)),
                                    Image.Resampling.BICUBIC)
            pose.alpha_composite(shifted)

        angle = math.radians(key.get("turn", 0))
        shift = key.get("x", 0)
        turned = turn_joint(pose, hip, (hip[0] + shift, hip[1]), angle)
        left, top, right, bottom = turned.getbbox()
        silhouette = turned.crop((left, top, right, bottom))
        height = round(silhouette.height * key.get("projection", 1))
        if height != silhouette.height:
            silhouette = silhouette.resize((silhouette.width, height), Image.Resampling.BICUBIC)
        y = top if key.get("air") else floor - height
        frame_name = f"{fighter}-{name}"
        frame = Image.new("RGBA", POSE_SIZE)
        frame.alpha_composite(silhouette, (left, y))
        frames.append((frame_name, frame, 0))
        names[name] = frame_name

        if collar and name in ("seized", "pummelled", "released", "tumble"):
            x, cy = off_joint(collar, hip, angle)
            cy = y + (cy - top) * height / (bottom - top)
            collars[frame_name] = {"x": (x + shift) / POSE_SIZE[0], "y": cy / POSE_SIZE[1]}

    return {
        "readyFrame": profile["ready"],
        "walkLoopTicks": profile["walk_ticks"],
        "reactionClips": {state: [{"tick": tick, "frame": names[name]} for tick, name in sequence]
                          for state, sequence in clips.items()},
        "collars": collars,
        "reactionSource": {"rig": settings["rig"], "readyFrame": profile["ready"],
                           "manifest": "art/references/regular-enemy-reactions.json"},
    }


def pack_enemy_attack(path, data, ffmpeg):
    action = data["action"]
    fighter, contact_tick = ENEMY_ATTACKS[action]
    reference_height = int(data["reference_height"])
    if reference_height <= 0:
        raise ValueError("An enemy attack needs a positive reference height.")
    phases = attack_clip(data)
    if action == "sword" and data.get("rig"):
        frames = list(sword_rig(data))
    elif action == "aim" and data.get("rig"):
        frames = list(archer_rig(data))
    elif action == "smash" and data.get("rig"):
        frames = list(brute_rig(data))
    else:
        frames = list(reviewed_frames(path, data, ffmpeg))
    meta = {
        "referenceHeight": reference_height,
        "markers": {action: contact_tick},
        "attackClips": {action: phases},
        "source": {action: data["source"]},
    }
    if data.get("ready"):
        ground_x, ground_y = data["ready"]["ground"]
        collar_x, collar_y = data["collar"]
        meta["readyFrame"] = "archer-ready"
        meta["collar"] = {
            "x": (GROUND[0] + round((collar_x - ground_x) * data["scale"])) / POSE_SIZE[0],
            "y": (GROUND[1] + round((collar_y - ground_y) * data["scale"])) / POSE_SIZE[1],
        }
    meta.update(enemy_reactions(fighter, data["source"], frames))
    pack(fighter + "-motion", frames, meta)


def sample_video(source, output, ffmpeg, samples=None, sample_fps=SOURCE_FPS):
    filters = f"fps={sample_fps}"
    if samples:
        filters += ",select=" + "+".join(f"eq(n\\,{index})" for index in samples)
    subprocess.run([
        ffmpeg, "-hide_banner", "-loglevel", "error", "-i", str(source), "-map", "0:v:0",
        "-vf", filters, "-fps_mode", "passthrough", str(output / "frame-%04d.png"),
    ], check=True)
    return sorted(output.glob("frame-*.png"))


def key_cyan(image):
    """Remove the cyan plate and its tinted contact shadow, then despill soft edges."""
    frame = image.convert("RGBA")
    pixels = frame.load()
    for y in range(frame.height):
        for x in range(frame.width):
            r, g, b, _ = pixels[x, y]
            cyan = min(g, b) - r
            dominance = cyan / max(32, min(g, b))
            if dominance >= 0.53:
                pixels[x, y] = (0, 0, 0, 0)
            elif dominance > 0.18:
                alpha = round(255 * (0.53 - dominance) / 0.35)
                spill = round(cyan * (1 - alpha / 255))
                pixels[x, y] = (r, g - spill, b - spill, alpha)
    return frame


def decode(source, output, ffmpeg, sample_fps):
    """Decode and key candidate frames for manual alignment and review."""
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        frames = sample_video(source, Path(scratch), ffmpeg, sample_fps=sample_fps)
        if not frames:
            raise ValueError("The video decoded without readable frames.")
        for path in frames:
            with Image.open(path) as image:
                key_cyan(image).save(output / path.name)
        print(f"Decoded {len(frames)} candidate frames into {output}")


def pack_hero(manifests, ffmpeg):
    rig = json.loads((REF / "guan-yu-ready-rig.json").read_text())
    for name, expected in rig["source"].items():
        if hashlib.sha256((REF / name).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Guan Yu's rig requires the measured {name} source.")
    hero = load("guan-yu-master.png")
    hero.thumbnail(READY_SIZE, Image.Resampling.LANCZOS)
    ready = anchored(hero, READY_GROUND)
    idle = rig["idle"]
    frames = []
    for index in range(idle["count"]):
        wave = math.sin(index * math.tau / idle["count"])
        frames.append((f"idle-{index}", idle_guard(ready, idle, 4.7 * wave, 2.4 * wave), idle["duration_ms"]))
    frames.extend((f"walk-{i}", anchored(deform(hero, i * math.tau / 8, True), READY_GROUND), 83)
                  for i in range(8))
    frames.extend(strike_contacts())
    grapple_frames, grip_points = articulate_grapple(ready, rig)
    frames.extend(grapple_frames)
    source = {
        "strikeContacts": STRIKE_SOURCE,
        "grapplePoses": GRAPPLE_SOURCE,
        "idle": {"provider": "Local textured rig", "original": "art/references/guan-yu-master.png",
                 "sha256": rig["source"]["guan-yu-master.png"]},
        "grapple": {"provider": "Local textured rig", "original": f"art/references/{GRAPPLE_SOURCE}",
                    "sha256": rig["source"][GRAPPLE_SOURCE], "manifest": "art/references/guan-yu-ready-rig.json"},
    }
    attack_clips = {}
    for action, (path, data) in manifests.items():
        if action in MOTION_ACTIONS:
            frames = [frame for frame in frames if not frame[0].startswith(action + "-")]
        else:
            attack_clips[action] = attack_clip(data)
        accepted = list(reviewed_frames(path, data, ffmpeg))
        if not accepted:
            raise ValueError("The approval manifest contains no frames.")
        frames.extend(accepted)
        source[action] = data["source"]
    pack("guan-motion", frames, {
        "referenceHeight": READY_SIZE[1],
        "gripPoints": grip_points,
        "grappleClips": {
            name: {**clip, "frames": [{"tick": tick, "frame": pose} for tick, pose in clip["frames"]]}
            for name, clip in rig["clips"].items()
        },
        "walkLoop": True,
        "motionLoop": {name: name in ("idle", "walk") for name in MOTION_ACTIONS},
        "markers": CONTACT_TICKS,
        "attackClips": attack_clips,
        "source": source,
    })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", type=Path)
    parser.add_argument("--frames", type=Path, default=ROOT / "art/raw/frames")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--sample-fps", type=int, default=SOURCE_FPS, help="Sample rate for --video review.")
    standalone = parser.add_mutually_exclusive_group()
    standalone.add_argument("--sword-only", action="store_true", help="Rebuild the Sword Soldier attack atlas alone.")
    standalone.add_argument("--spear-only", action="store_true", help="Rebuild the Spearman attack atlas alone.")
    standalone.add_argument("--archer-only", action="store_true", help="Rebuild the Archer attack atlas alone.")
    standalone.add_argument("--brute-only", action="store_true", help="Rebuild the Brute attack atlas alone.")
    standalone.add_argument("--boss-only", action="store_true", help="Rebuild Yu Jin's attack atlas alone.")
    standalone.add_argument("--hero-only", action="store_true", help="Rebuild Guan Yu's motion atlas alone.")
    parser.add_argument(
        "--approved", type=Path, action="append", default=[],
        help="Add or override an approved animation manifest. Can be repeated.",
    )
    args = parser.parse_args()
    if args.video:
        decode(args.video, args.frames, args.ffmpeg, args.sample_fps)
        return

    OUT.mkdir(parents=True, exist_ok=True)
    manifests = {}
    for path in [*sorted((REF / "video").glob("*.approved.json")), *args.approved]:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        manifests[data["action"]] = (path, data)
    if args.boss_only:
        if "boss" not in manifests:
            parser.error("--boss-only requires Yu Jin's approved attack manifest.")
        pack_boss(manifests["boss"][1])
        return
    if args.hero_only:
        pack_hero({move: pair for move, pair in manifests.items() if move not in ENEMY_ATTACKS and move != "boss"},
                  args.ffmpeg)
        return
    selected = next((action for action, (role, _) in ENEMY_ATTACKS.items() if getattr(args, role + "_only")), None)
    if selected:
        action = selected
        result = manifests.get(action)
        if not result:
            parser.error(f"The requested atlas needs an approved {action} manifest.")
        pack_enemy_attack(*result, args.ffmpeg)
        return
    for action in ENEMY_ATTACKS:
        if action in manifests:
            pack_enemy_attack(*manifests.pop(action), args.ffmpeg)
    if "boss" in manifests:
        pack_boss(manifests.pop("boss")[1])

    hero = load("guan-yu-master.png")
    motion_reference(hero)
    webp(hero, "guan-yu", 820, 820)
    pack_hero(manifests, args.ffmpeg)
    webp(load("fleet-master.png").convert("RGB"), "fleet", 1920, 1080)
    webp(load("command-deck-master.png").convert("RGB"), "command-deck", 1920, 1080)
    webp(load("yu-jin-master.png"), "boss", 650, 750)
    pieces("wei-roster.png", ("sword", "spear", "archer", "brute"), 470, 550)
    pieces("deck-props.png", ("crate", "barrel", "bun", "chicken"), 200, 200)
    scale_guide()


if __name__ == "__main__":
    main()

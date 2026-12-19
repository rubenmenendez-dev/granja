import bpy
import math
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, rgba, roughness=0.55, metallic=0.0, subsurface=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Subsurface Weight"].default_value = subsurface
    return mat

skin = material("Skin", (0.42, 0.245, 0.155, 1), roughness=0.48, subsurface=0.06)
skin_deep = material("Skin shadow", (0.245, 0.125, 0.075, 1), roughness=0.58)
shirt = material("Cotton overshirt", (0.38, 0.43, 0.34, 1), roughness=0.82)
shirt_dark = material("Cotton seams", (0.18, 0.22, 0.17, 1), roughness=0.88)
denim = material("Indigo denim", (0.045, 0.085, 0.11, 1), roughness=0.74)
leather = material("Leather boots", (0.09, 0.055, 0.032, 1), roughness=0.42)
hair = material("Dark hair", (0.018, 0.012, 0.008, 1), roughness=0.5)
eye = material("Iris", (0.055, 0.095, 0.12, 1), roughness=0.18)
hat = material("Canvas hat", (0.48, 0.42, 0.25, 1), roughness=0.92)

def smooth(obj):
    if hasattr(obj.data, "polygons"):
        for poly in obj.data.polygons:
            poly.use_smooth = True
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    obj.select_set(False)

def uv(name, loc, scale, mat, segments=32, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    smooth(obj)
    return obj

def cube(name, loc, scale, mat, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Edge softness", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.affect = "EDGES"
    smooth(obj)
    return obj

def cylinder(name, loc, radius, depth, mat, vertices=24, scale=(1,1,1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj=bpy.context.object
    obj.name=name
    obj.scale=scale
    obj.data.materials.append(mat)
    smooth(obj)
    return obj

# Torso and shirt
bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1, location=(0, 0, 1.82))
torso=bpy.context.object; torso.name="Overshirt torso"; torso.scale=(0.46,0.25,0.72); torso.data.materials.append(shirt); smooth(torso)
cube("Waist", (0,0,1.18), (0.42,0.23,0.32), denim, 0.05)
cube("Collar left", (-0.15,-0.20,2.34), (0.16,0.035,0.22), shirt_dark, 0.02).rotation_euler[1]=math.radians(-18)
cube("Collar right", (0.15,-0.20,2.34), (0.16,0.035,0.22), shirt_dark, 0.02).rotation_euler[1]=math.radians(18)

# Neck, head, ears and face
cylinder("Neck", (0,0,2.48), 0.15, 0.34, skin, 24)
head=uv("Head", (0,-0.035,2.88), (0.32,0.27,0.39), skin, 48, 32)
uv("Left ear", (-0.33,-0.02,2.88), (0.065,0.035,0.10), skin, 20, 12)
uv("Right ear", (0.33,-0.02,2.88), (0.065,0.035,0.10), skin, 20, 12)

# Eyes, eyelids, nose and mouth
for x in (-0.105, 0.105):
    uv("Eye white", (x,-0.286,2.91), (0.055,0.018,0.035), skin_deep, 16, 10)
    uv("Iris", (x,-0.302,2.91), (0.027,0.012,0.027), eye, 16, 10)
uv("Nose", (0,-0.307,2.82), (0.065,0.045,0.11), skin, 20, 12)
cube("Lip upper", (0,-0.305,2.70), (0.105,0.012,0.018), skin_deep, 0.008)
cube("Lip lower", (0,-0.307,2.655), (0.085,0.012,0.012), skin, 0.006)

# Hair cap and short strands
uv("Hair cap", (0,-0.01,3.15), (0.33,0.28,0.22), hair, 40, 24)
for i in range(180):
    z=3.05+(i%12)*0.018
    angle=(i*2.399)
    radius=0.22+(i%5)*0.018
    x=math.cos(angle)*radius
    y=-0.13+math.sin(angle)*radius*0.72
    strand=uv("Hair strand", (x,y,z), (0.018,0.018,0.06), hair, 8, 6)
    strand.rotation_euler[1]=angle*0.16

# Arms
for side in (-1,1):
    upper=cylinder("Upper arm", (side*0.56,-0.01,2.05), 0.14, 0.58, shirt, 20)
    upper.rotation_euler[1]=side*math.radians(8)
    fore=cylinder("Forearm", (side*0.64,-0.01,1.56), 0.115, 0.55, skin, 20)
    fore.rotation_euler[1]=side*math.radians(5)
    uv("Hand", (side*0.68,-0.01,1.25), (0.13,0.09,0.16), skin, 20, 12)

# Legs and boots
for side in (-1,1):
    leg=cylinder("Leg", (side*0.22,0,0.68), 0.16, 1.05, denim, 24)
    leg.scale=(1.05,1.05,1)
    boot=cube("Boot", (side*0.22,-0.09,0.12), (0.20,0.29,0.16), leather, 0.04)
    uv("Boot sole", (side*0.22,-0.15,0.015), (0.21,0.31,0.035), leather, 16, 8)

# Canvas work hat
cylinder("Hat crown", (0,-0.02,3.41), 0.31, 0.10, hat, 32)
cylinder("Hat brim", (0,-0.02,3.34), 0.48, 0.035, hat, 40)

# Export
scene=bpy.context.scene
scene.unit_settings.system="METRIC"
out="/root/granja/assets/protagonist.glb"
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True)
print(out)

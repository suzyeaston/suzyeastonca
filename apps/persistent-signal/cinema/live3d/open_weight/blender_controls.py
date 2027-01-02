"""Geometric controls from the exact render camera, Blender 4.3.
No ML depth estimator, no facial crops and no screen-space deformation.
Outputs are local-only and must not be committed.
"""
import json
import math
from pathlib import Path


class ControlExporter:
    """Render aligned Z and heroine silhouette passes alongside beauty frames."""

    def __init__(self, scene, root, actor_collection, near=1.8, far=18.0):
        self.scene = scene
        self.root = Path(root).resolve()
        self.actor = actor_collection
        self.near, self.far = near, far
        if not 0 < near < far:
            raise ValueError("Invalid depth interval")
        layer = scene.view_layers[0]
        layer.use_pass_z = True
        layer.use_pass_object_index = True
        layer.pass_alpha_threshold = .5
        scene.use_nodes = True
        tree = scene.node_tree
        tree.nodes.clear()
        rl = tree.nodes.new('CompositorNodeRLayers')
        rl.layer = layer.name
        composite = tree.nodes.new('CompositorNodeComposite')
        tree.links.new(rl.outputs['Image'], composite.inputs['Image'])
        # Convert perspective Z into a fixed inverse-distance interval:
        # near is bright, distant geometry/sky is dark. No per-frame normalization
        # (which would cause depth pumping). Raw bypasses the beauty AgX transform.
        reciprocal = tree.nodes.new('CompositorNodeMath')
        reciprocal.operation = 'DIVIDE'
        reciprocal.inputs[0].default_value = 1.
        tree.links.new(rl.outputs['Depth'], reciprocal.inputs[1])
        remap = tree.nodes.new('CompositorNodeMapRange')
        remap.inputs['From Min'].default_value = 1./far
        remap.inputs['From Max'].default_value = 1./near
        remap.inputs['To Min'].default_value = 0.
        remap.inputs['To Max'].default_value = 1.
        remap.use_clamp = True
        tree.links.new(reciprocal.outputs[0], remap.inputs['Value'])
        mask = tree.nodes.new('CompositorNodeIDMask')
        mask.index = 1
        mask.use_antialiasing = True
        tree.links.new(rl.outputs['IndexOB'], mask.inputs[0])
        self.outputs = {}
        for name, socket in [('depth', remap.outputs[0]), ('hero-mask', mask.outputs[0])]:
            node = tree.nodes.new('CompositorNodeOutputFile')
            node.format.file_format = 'PNG'
            node.format.color_mode = 'BW'
            node.format.color_depth = '8'
            node.format.color_management = 'OVERRIDE'
            node.format.view_settings.view_transform = 'Raw'
            tree.links.new(socket, node.inputs[0])
            self.outputs[name] = node

    def before_frame(self, month, frame, camera):
        self.directory = self.root / f'{month:02d}'
        self.directory.mkdir(parents=True, exist_ok=True)
        for obj in self.actor.all_objects:
            if obj.type in {'MESH', 'CURVE', 'SURFACE', 'FONT', 'META'}:
                obj.pass_index = 1
        # File-output nodes append Blender's scene frame number; do not
        # frame_set() here: the manual rig and camera are already posed.
        self.pending = {}
        for name, node in self.outputs.items():
            node.base_path = str(self.directory)
            prefix = f'.{name}-{frame:05d}-'
            node.file_slots[0].path = prefix
            self.pending[name] = self.directory / f'{prefix}{self.scene.frame_current:04d}.png'
            if self.pending[name].exists():
                self.pending[name].unlink()

    def after_frame(self, month, frame, camera, azimuth, beauty):
        files = {}
        for name, source in self.pending.items():
            target = self.directory / f'{name}-{frame:05d}.png'
            if not source.is_file():
                raise RuntimeError(f'Missing compositor output: {source}')
            source.replace(target)
            files[name] = target.name
        meta = {
            'schema': 'persistent-signal.geometric-control.v1',
            'month': month, 'frame': frame, 'fps': self.scene.render.fps,
            'width': self.scene.render.resolution_x,
            'height': self.scene.render.resolution_y,
            'azimuth_degrees_unwrapped': math.degrees(azimuth),
            'camera_world': [list(row) for row in camera.matrix_world],
            'lens_mm': camera.data.lens,
            'depth_encoding': 'inverse-distance-near-white',
            'depth_near_m': self.near, 'depth_far_m': self.far,
            'beauty_file': beauty.name, 'depth_file': files['depth'],
            'hero_mask_file': files['hero-mask'],
        }
        dest = self.directory / f'control-{frame:05d}.json'
        tmp = dest.with_suffix('.tmp')
        tmp.write_text(json.dumps(meta, indent=2)+'\n')
        tmp.replace(dest)

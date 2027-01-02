"""Continuous hero-relative rail and twelve-look transition sampling.

Coordinates are Blender world metres (Z up, +Y character front).
The actor is held at the origin and its world yaw is not driven by the camera.
No images, scene rotations or individual month resets are used.
"""
import math

def smoothstep(x):
    x = min(1., max(0., x))
    return x*x*(3.-2.*x)

def sample_rail(progress,revolutions=1):
    """A 360-degree orbit over the full film, including both endpoints."""
    if not math.isfinite(progress) or not 0 <= progress <= 1:
        raise ValueError("progress must be in [0,1]")
    if type(revolutions)!=int or revolutions<1:
        raise ValueError("revolutions must be a positive integer")
    a = math.tau*progress*revolutions
    r = 3.8-.32*math.cos(a)
    elevation = 1.43+.14*math.sin(a)
    return {
        "position": (r*math.sin(a), r*math.cos(a), elevation),
        "target": (0.,0.,.90+.03*math.cos(a)),
        "azimuth": a, "actor_yaw": 0.,
        "lens": 37.+2.*math.cos(a)
    }

def look_weights(progress, transition=.16):
    """Blend neighboring look states around each actual month boundary.

    Twelve looks, eleven internal transitions, no December-to-January loop.
    Transition is a half-width in chapter units; all weights sum to one.
    Do not switch identity or topology, only interpolable appearance channels.
    """
    if not math.isfinite(progress) or not 0<=progress<=1:
        raise ValueError("progress must be in [0,1]")
    if not math.isfinite(transition) or not 0<transition<.5:
        raise ValueError("transition must be in (0,.5)")
    time=12*progress
    nearest=round(time)
    weights=[0.]*12
    if 1<=nearest<=11 and abs(time-nearest)<transition:
        w=smoothstep((time-nearest+transition)/(2*transition))
        weights[nearest-1],weights[nearest]=1-w,w
    else:
        weights[min(11,int(time))]=1.
    return tuple(weights)

def blend_looks(progress, looks):
    """Blend any equally shaped numeric control vectors on the stable rig."""
    if len(looks)!=12 or not looks[0]:
        raise ValueError("Expected twelve nonempty look vectors")
    width=len(looks[0])
    if any(len(look)!=width or any(not math.isfinite(x) for x in look) for look in looks):
        raise ValueError("Look vectors must have equal finite numeric channels")
    w=look_weights(progress)
    return tuple(sum(w_i*look[j] for w_i,look in zip(w,looks)) for j in range(width))

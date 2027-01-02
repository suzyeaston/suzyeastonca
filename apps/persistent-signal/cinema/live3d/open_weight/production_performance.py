"""Art-directed blocking: one continuous performer, twelve intentions.

Angles and reach vectors are authored in world metres (+Y forward, +Z up).
These are motion-direction controls, not a claim of mocap or finished acting.
"""
import math
from connected_motion import look_weights, smoothstep

# Upper arm lateral reach, forward reach, vertical reach; forearm values.
# Separate left and right: quiet opening, comic beat, music, relinquish,
# anticipation, connection, carrying, play, grief, performance, arrival, joy.
BEATS = (
    ("opening", (.31,.18,-.90),(.21,.60,-.60),(.27,.10,-.95),(.16,.30,-.91), -.04,.08),
    ("comic beat", (.48,.28,-.70),(.30,.75,.20),(.29,.12,-.91),(.12,.32,-.79), .10,-.06),
    ("listening", (.28,.13,-.92),(.14,.68,-.23),(.29,.22,-.86),(.24,.75,.04), -.09,.04),
    ("letting go", (.47,.21,-.86),(.42,.42,-.70),(.41,.13,-.88),(.37,.34,-.79), -.13,-.03),
    ("looking ahead", (.30,.13,-.93),(.16,.46,-.81),(.44,.28,-.75),(.32,.69,.11), .10,.07),
    ("connection", (.41,.35,-.77),(.12,.83,-.20),(.38,.25,-.85),(.16,.68,-.43), .04,-.06),
    ("carrying", (.34,.18,-.91),(.13,.67,-.39),(.33,.14,-.89),(.12,.62,-.48), -.08,.04),
    ("play", (.52,.25,-.74),(.16,.72,.24),(.34,.12,-.90),(.29,.43,-.78), .15,.09),
    ("remembrance", (.27,.09,-.97),(.13,.26,-.94),(.26,.12,-.94),(.09,.41,-.85), -.14,-.08),
    ("performance", (.51,.26,-.71),(.24,.78,.16),(.48,.31,-.76),(.27,.68,.06), .08,.04),
    ("arrival", (.32,.11,-.94),(.10,.47,-.76),(.36,.16,-.91),(.29,.54,-.56), .00,.03),
    ("celebration", (.49,.29,-.77),(.18,.77,.14),(.46,.31,-.78),(.24,.76,-.10), .12,.09),
)
REST=((.21,.10,-.97),(.11,.22,-.96),(.235,.08,-.965),(.095,.16,-.98))

def performance_pose(progress):
    """Smoothly ease a distinct gesture into and out of each chapter.

    No camera-dependent body turn. A small breathing signal is shared over the
    full minute, independent of the chapter rhythm; no discontinuities at cuts.
    """
    if not math.isfinite(progress) or not 0<=progress<=1:
        raise ValueError("progress must be in [0,1]")
    u=12*progress
    phase=u-min(11,int(u))
    # Every beat has anticipation, a held intention and release.
    attack=smoothstep(phase/.32)
    release=smoothstep((1-phase)/.28)
    amount=attack*release
    weights=look_weights(progress)
    breath=.018*math.sin(math.tau*progress*14)
    arms=[]
    for index,r in enumerate(REST):
        b=tuple(sum(w*beat[index+1][j] for w,beat in zip(weights,BEATS)) for j in range(3))
        x,y,z=(r[j]+amount*(b[j]-r[j]) for j in range(3))
        arms.append((x,y+breath*(1 if index<2 else -.75),z))
    return {
        "arms":tuple(arms),
        "head_yaw":sum(w*b[5] for w,b in zip(weights,BEATS))*amount+.060*math.sin(math.tau*progress*2),
        "head_pitch":sum(w*b[6] for w,b in zip(weights,BEATS))*amount,
        "body_twist":.050*math.sin(math.tau*progress*3),
        "breath":breath,
    }


def shutter_pose(frame, frames_per_month=80):
    """Practical stage wipe cues on the full timeline, independent of scene resets.

    A closed shutter at the 11 month seams and three intra-chapter set cuts
    masks most of the background change, never the performer.
    """
    if type(frame) is not int or not 0<=frame<12*frames_per_month:
        raise ValueError("frame outside year")
    boundaries=[k*frames_per_month for k in range(1,12)]+[
        k*frames_per_month+frames_per_month//2 for k in (9,10,11)]
    nearest=min(boundaries,key=lambda k:abs(frame-k))
    delta=frame-nearest
    if abs(delta)>9:
        return None
    progress=smoothstep((delta+9)/18)
    return (progress*2-1)*3.7*(1 if boundaries.index(nearest)%2==0 else -1)

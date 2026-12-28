"""Rubbish round kit: a rear-loading dustbin lorry, the big four-wheeled bin that hooks on its lift,
and black refuse bags.
Run: blender -b -t 3 --python-exit-code 1 -P scripts/bake-refuse-kit.py [-- lorry bin bags] [--pictures DIR]
Original designs for the game: no real make, council, company, badge or serial number is copied.
Shares its mesh, colour strip, export and picture helpers with bake-festival-life.py.

glTF space: x to the item's left (the kerb side in the UK), y up, z forward. 1 unit = 1 metre, ground at y=0.
Everything on a model shares one material with a tiny colour strip, so a node is one draw.

LORRY  origin on the ground under the middle of the lorry; 2.5 m wide, about 3.4 m high.
 Chassis, cab and load body never move. Moving parts, all turning about x unless it says otherwise:
  Steer_* (y) > Wheel_*   front pair, drive pair, rear-steer pair
  Tailgate                hinge at the top of the body, + swings it up and open
   LiftArms               + tips the bin into the hopper
    LiftComb (slides y)   hooks under the bin's front lip
     BinSocket            a hooked bin's origin sits here, facing the same way as the lorry
   PackerCarriage (slides along PACK_DIR) > PackerBlade   + swings the blade out over the rubbish
   LiftLever              the lever a crew member works; LeverPoint is where they stand
   HopperLoad             bags lying in the hopper
  TailgateRam_L/R, Tailgate > TailgateRod_L/R   turn to keep pointing at each other
BIN    origin on the ground under the middle; hook lip on the front (+z), lid hinge at the back.
 Lid (- opens), Castor_* (y) > CastorWheel_* (x), Fill_1..3 (show one, or none)
BAGS   one file of separate pieces: bag-roll, bag-flat, bag-liner, bin-rubbish, bag-open, bag-full, bag-pile.
"""

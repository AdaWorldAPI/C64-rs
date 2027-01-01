; STARWAKE | PAL 6510, joystick 2. Original game and music.
; RAM $02 phase (0 intro 1 flight 2 loss 3 win), $03 prisms, $04 hull
; $05 pulse recharge $06 invulnerable $07 speed $08 frame $09 rng
; $0a fire edge $0b input $0c music clock $0d phrase $0e sprite x high
; $10 pulse duration $11 scratch $12 respawn count $13 hit flash
; $40-46, $48-4e, $50-56 sprite xlo, xhi, y in VIC coordinates
; Graphics, banners, and score tables are supplied by the browser's artist.
.org $0801
.byte $0b,$08,$0a,$00,$9e,$32,$30,$36,$31,$00,$00,$00
boot:
 sei
 cld
 lda #$00
 sta $dc02
 sta $d020
 sta $d021
 sta $d01b
 sta $d01c
 sta $d01d
 sta $d017
 sta $d011
 sta $02
 sta $0c
 sta $0d
 sta $08
 sta $0a
 lda $dd02
 ora #$03
 sta $dd02
 lda $dd00
 ora #$03
 sta $dd00
 lda #$18
 sta $d018
 lda #$08
 sta $d016
 ldx #$00
ink:
 lda $1800,x
 sta $0400,x
 lda $1900,x
 sta $0500,x
 lda $1a00,x
 sta $0600,x
 lda $1b00,x
 sta $0700,x
 inx
 bne ink
 lda #$3b
 sta $d011
 lda #$7f
 sta $d01c
 sta $d015
 lda #$01
 sta $d025
 lda #$00
 sta $d026
 ldx #$06
cast:
 lda $1200,x
 sta $07f8,x
 lda $1210,x
 sta $d027,x
 dex
 bpl cast
 lda #$0d
 sta $d418
 lda #$12
 sta $d405
 sta $d40c
 sta $d413
 lda #$89
 sta $d406
 sta $d40d
 sta $d414
 jsr reset
 jsr banner
 jsr project
raster:
 lda $d011
 bpl raster
sync:
 lda $d011
 bmi sync
 jsr score
 inc $08
 lda $dc00
 eor #$ff
 sta $0b
 and #$10
 beq released
 lda $0a
 bne decide
 inc $0a
 lda $02
 cmp #$01
 beq pulse
 jsr reset
 lda #$01
 sta $02
 jsr banner
 jmp display
pulse:
 lda $05
 bne decide
 lda #$96
 sta $05
 lda #$32
 sta $10
 jmp decide
released:
 sta $0a
decide:
 lda $02
 cmp #$01
 bne display
 jsr pilot
 jsr swarm
display:
 jsr project
 jsr readout
 jmp raster
reset:
 lda #$00
 sta $03
 sta $05
 sta $06
 sta $10
 sta $12
 sta $13
 lda #$03
 sta $04
 lda #$02
 sta $07
 lda #$b9
 sta $09
 ldx #$06
positions:
 lda $1220,x
 sta $40,x
 lda $1230,x
 sta $48,x
 lda $1240,x
 sta $50,x
 dex
 bpl positions
 rts
pilot:
 lda $05
 beq protect
 dec $05
protect:
 lda $06
 beq shield
 dec $06
shield:
 lda $10
 beq flash
 dec $10
flash:
 lda $13
 beq up
 dec $13
up:
 lda $0b
 and #$01
 beq down
 lda $50
 cmp #$44
 bcc down
 sbc #$03
 sta $50
down:
 lda $0b
 and #$02
 beq left
 lda $50
 cmp #$d4
 bcs left
 adc #$03
 sta $50
left:
 lda $0b
 and #$04
 beq right
 lda $40
 cmp #$21
 bcc right
 sbc #$03
 sta $40
right:
 lda $0b
 and #$08
 beq steered
 lda $40
 cmp #$eb
 bcs steered
 adc #$03
 sta $40
steered:
 rts
swarm:
 ldx #$06
drift:
 lda $40,x
 cmp $07
 bcs withinpage
 dec $48,x
withinpage:
 sec
 sbc $07
 sta $40,x
 lda $48,x
 bmi recycle
 bne advance
 lda $40,x
 cmp #$04
 bcc recycle
 lda $50,x
 beq advance
 lda $40,x
 sec
 sbc $40
 clc
 adc #$10
 cmp #$21
 bcs advance
 lda $50,x
 sec
 sbc $50
 clc
 adc #$0e
 cmp #$1d
 bcs advance
 jsr contact
 lda $02
 cmp #$01
 bne finish
advance:
 dex
 bne drift
finish:
 rts
recycle:
 lda #$54
 sta $40,x
 lda #$01
 sta $48,x
 inc $12
 lda $09
 asl a
 bcc seed
 eor #$1d
seed:
 sta $09
 and #$7f
 clc
 adc #$49
 sta $50,x
 jmp advance
contact:
 lda #$00
 sta $50,x
 txa
 and #$01
 beq mine
 inc $03
 lda #$09
 sta $13
 lda $03
 cmp #$04
 beq faster
 cmp #$08
 beq faster
 cmp #$0c
 bne exit
 lda #$03
 sta $02
 jmp banner
faster:
 inc $07
exit:
 rts
mine:
 lda $06
 ora $10
 bne exit
 lda #$46
 sta $06
 dec $04
 bne exit
 lda #$02
 sta $02
 jmp banner
project:
 lda #$00
 sta $0e
 ldx #$06
place:
 txa
 asl a
 tay
 lda $40,x
 sta $d000,y
 lda $50,x
 sta $d001,y
 lda $48,x
 beq onleft
 lda $1250,x
 ora $0e
 sta $0e
onleft:
 dex
 bpl place
 lda $0e
 sta $d010
 lda #$03
 sta $d027
 lda $10
 beq blink
 lda #$0d
 sta $d027
blink:
 lda #$7f
 sta $d015
 lda $06
 beq shown
 lda $08
 and #$04
 beq shown
 lda #$7e
 sta $d015
shown:
 rts
readout:
 ldy $03
 ldx $1260,y
 ldy #$00
ones:
 lda $1300,x
 sta $2050,y
 inx
 iny
 cpy #$08
 bne ones
 ldx #$00
 lda $03
 cmp #$0a
 bcc tens
 ldx #$08
tens:
 ldy #$00
tensloop:
 lda $1300,x
 sta $2048,y
 inx
 iny
 cpy #$08
 bne tensloop
 lda $04
 asl a
 asl a
 asl a
 tax
 ldy #$00
hearts:
 lda $1300,x
 sta $20a8,y
 inx
 iny
 cpy #$08
 bne hearts
 lda $05
 beq ready
 lda #$20
 bne bar
ready:
 lda #$d0
bar:
 sta $0420
 sta $0421
 sta $0422
 sta $0423
 sta $0424
 rts
banner:
 lda $02
 beq startmsg
 cmp #$01
 beq blankmsg
 cmp #$02
 beq lostmsg
 ldx #$00
victory:
 lda $1700,x
 sta $3e20,x
 inx
 bne victory
 rts
startmsg:
 ldx #$00
invite:
 lda $1400,x
 sta $3e20,x
 inx
 bne invite
 rts
blankmsg:
 ldx #$00
clearmsg:
 lda $1500,x
 sta $3e20,x
 inx
 bne clearmsg
 rts
lostmsg:
 ldx #$00
loss:
 lda $1600,x
 sta $3e20,x
 inx
 bne loss
 rts
; One 8th every 12 PAL ticks. Three monophonic voices.
score:
 lda $0c
 beq note
 cmp #$0a
 bne count
 lda #$20
 sta $d404
 lda #$10
 sta $d40b
 sta $d412
 jmp count
note:
 ldx $0d
 lda $1c00,x
 sta $d400
 lda $1c80,x
 sta $d401
 lda $1d00,x
 sta $d407
 lda $1d80,x
 sta $d408
 lda $1e00,x
 sta $d40e
 lda $1e80,x
 sta $d40f
 lda #$21
 sta $d404
 lda #$11
 sta $d40b
 sta $d412
 inx
 txa
 and #$7f
 sta $0d
count:
 inc $0c
 lda $0c
 cmp #$0c
 bne played
 lda #$00
 sta $0c
played:
 rts

<?php
/*
Template Name: Vancouver Tech Events
*/

get_header();
?>
<div id="primary" class="content-area">
    <main id="main" class="site-main" role="main">
        <?php if ( function_exists( 'suzy_power_panel' ) ) { suzy_power_panel( true ); } ?>
        <?php if ( function_exists( 'suzy_transit_panel' ) ) { suzy_transit_panel( 'events' ); } ?>
        <?php if ( function_exists( 'suzy_telecom_panel' ) ) { suzy_telecom_panel( 'events' ); } ?>
        <?php
        if ( have_posts() ) :
            while ( have_posts() ) :
                the_post();
                $classes = implode( ' ', get_post_class() );
                ?>
                <article id="post-<?php echo esc_attr( get_the_ID() ); ?>" class="<?php echo esc_attr( $classes ); ?>">
                    <div class="entry-content">
                        <?php the_content(); ?>
                    </div>
                </article>
                <?php
            endwhile;
        endif;

        echo suzy_render_vancouver_tech_events_html();
        ?>
    </main>
</div>
<?php
get_footer();

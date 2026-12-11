package com.lumivance.app.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.util.UUID

class LocalAlbumStoreTest {

    @Test
    fun spaceKeyIsolatesIdentitiesAndHidesRawIds() {
        val guest = LocalAlbumStore.spaceKey("server", "guest-1", "space-a")
        val otherGuest = LocalAlbumStore.spaceKey("server", "guest-2", "space-a")
        val otherSpace = LocalAlbumStore.spaceKey("server", "guest-1", "space-b")
        assertNotEquals(guest, otherGuest)
        assertNotEquals(guest, otherSpace)
        assertFalse(guest.contains("guest-1"))
        assertFalse(guest.contains("space-a"))
        assertEquals(guest, LocalAlbumStore.spaceKey("server", "guest-1", "space-a"))
        assertEquals("local_offline", LocalAlbumStore.spaceKey("local_offline", "any", "any"))
    }

    @Test
    fun scaledDimensionsCapsLongestSide() {
        assertEquals(2048 to 1024, LocalAlbumStore.scaledDimensions(4000, 2000, 2048))
        assertEquals(480 to 480, LocalAlbumStore.scaledDimensions(3000, 3000, 480))
        assertEquals(800 to 600, LocalAlbumStore.scaledDimensions(800, 600, 2048))
    }

    @Test
    fun fileForRejectsTraversalAndUnknownIds() {
        val dir = Files.createTempDirectory("album-test").toFile()
        try {
            val store = LocalAlbumStore(dir)
            assertNull(store.fileFor("../index", "full"))
            assertNull(store.fileFor(UUID.randomUUID().toString(), "full"))
            assertNull(store.fileFor(UUID.randomUUID().toString(), "../../etc"))
            assertTrue(store.list().isEmpty())
            assertFalse(store.delete(UUID.randomUUID().toString()))
            assertFalse(store.delete("../../index"))
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun listAndDeleteRoundTripWithRealFiles() {
        val dir = Files.createTempDirectory("album-test").toFile()
        try {
            val id = UUID.randomUUID().toString()
            File(dir, "$id-full.jpg").writeBytes(byteArrayOf(1, 2, 3))
            File(dir, "$id-thumb.jpg").writeBytes(byteArrayOf(4, 5))
            File(dir, "index.json").writeText(
                """[{"id":"$id","name":"测试照片","createdAt":1,"width":10,"height":10,"size":3}]""",
            )
            val store = LocalAlbumStore(dir)
            assertEquals(1, store.list().size)
            assertEquals("测试照片", store.list()[0].name)
            assertTrue(store.fileFor(id, "thumb")!!.isFile)
            // A second space (different directory) cannot see or delete it.
            val otherDir = Files.createTempDirectory("album-other").toFile()
            try {
                val other = LocalAlbumStore(otherDir)
                assertTrue(other.list().isEmpty())
                assertNull(other.fileFor(id, "full"))
                assertFalse(other.delete(id))
            } finally {
                otherDir.deleteRecursively()
            }
            assertTrue(store.delete(id))
            assertTrue(store.list().isEmpty())
            assertFalse(File(dir, "$id-full.jpg").exists())
            assertFalse(File(dir, "$id-thumb.jpg").exists())
        } finally {
            dir.deleteRecursively()
        }
    }
}
